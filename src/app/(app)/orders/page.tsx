import Link from "next/link";
import { FlagCell, UrgentCell } from "@/components/order-cells";
import { Empty, Money, PageHead, StageTag, Tag } from "@/components/ui";
import { canEdit, isWh, requireModule } from "@/lib/auth";
import { WhOrders } from "@/components/wh-orders";
import { HScroll } from "@/components/hscroll";
import { fabricStates } from "@/lib/dash";
import { HoverCard } from "@/components/hover-card";
import { BasketBtn } from "@/components/basket-btn";
import { OrderSearch } from "@/components/order-search";
import type { OrderRow } from "@/lib/data";
import { dshow, ono } from "@/lib/format";
import { FLAG_COLS, STAGES } from "@/lib/meta";
import { richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";

type SP = Promise<Record<string, string | undefined>>;

export default async function OrdersSheet({ searchParams }: { searchParams: SP }) {
  const me = await requireModule("orders");
  const sp = await searchParams;
  const ed = canEdit(me, "orders");
  const sb = await db();
  let q = sb.from("kh_orders_v").select("*").order("no", { ascending: false }).limit(600);
  const st = sp.stage ?? "";
  if (st && !st.startsWith("x:")) q = q.eq("stage", st);
  else if (sp.all !== "1") q = q.not("stage", "in", "(sold,cancelled)");
  if (st === "x:urgent") q = q.eq("urgent", true);
  if (st === "x:wood") q = q.eq("wood_ready", "yes");
  if (st === "x:fabric") q = q.eq("fabric_ready", "yes");
  if (st === "x:mfg") q = q.eq("mfg_ready", "yes");
  if (st.startsWith("x:fab_")) {
    // حالة القماش من طلبيات القماش: لسا ما انطلب / انطلب وبالطريق / وصل
    const { data: fl } = await sb.from("kh_order_fabrics").select("order_id, order_date, received").eq("available", "no").limit(5000);
    const by = new Map<string, { order_date: string | null; received: boolean }[]>();
    (fl ?? []).forEach((x) => by.set(x.order_id, [...(by.get(x.order_id) ?? []), x]));
    const want = st.slice(6);
    const ids = [...by.entries()].filter(([, l]) => (l.some((x) => !x.received && !x.order_date) ? "todo" : l.some((x) => !x.received) ? "ordered" : "arrived") === want).map(([id]) => id);
    q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }
  if (sp.urgent === "1") q = q.eq("urgent", true);
  if (sp.late === "1") q = q.eq("late", true);
  if (sp.from) q = q.gte("order_date", sp.from);
  if (sp.to) q = q.lte("order_date", sp.to);
  if (sp.q) {
    const t = sp.q.replace(/[%,()]/g, " ").trim();
    q = q.or(`code.ilike.%${t}%,statement.ilike.%${t}%,cust_name.ilike.%${t}%,cust_phone.ilike.%${t}%,dealer_ref.ilike.%${t}%,end_name.ilike.%${t}%,end_phone.ilike.%${t}%,fabric_name.ilike.%${t}%,carpenter_details.ilike.%${t}%,cutter_details.ilike.%${t}%`);
  }
  const { data } = await q;
  const rows = (data ?? []) as OrderRow[];
  if (isWh(me)) return <WhOrders rows={rows} q={sp.q} all={sp.all === "1"} />;
  // حالة القماش من طلبيات القماش: طلبية القصيص بتنبعت بس لما يكون القماش متوفر أو وصل
  const [fabs, { data: shipped }] = await Promise.all([
    fabricStates(rows.map((r) => r.id)),
    sb.from("kh_shipment_orders").select("order_id").in("order_id", rows.length ? rows.map((r) => r.id) : ["00000000-0000-0000-0000-000000000000"]),
  ]);
  const inShip = new Set((shipped ?? []).map((x) => x.order_id)); // الطلبية بنقلة: جاهزيتها مقفولة
  const fabIn = (r: OrderRow) => { const f = fabs.get(r.id); return f ? f === "arrived" : !(r.fabric_available === "no" && !["yes", "exist"].includes(r.fabric_received)); };
  const canLoad = ed || me.perms.inv === "e" || me.perms.inv === "m";
  const flag = (r: OrderRow, key: string) => {
    const c = FLAG_COLS.find((x) => x.key === key)!;
    return <FlagCell id={r.id} field={key} kind={c.kind} value={String(r[key as keyof OrderRow])} editable={["wood_ready", "fabric_ready", "mfg_ready"].includes(key) && inShip.has(r.id) ? false : ed || (key === "loaded" && canLoad)} />;
  };
  const sum = (k: keyof OrderRow) => rows.reduce((a, r) => a + Number(r[k] || 0), 0);
  const box = (t: string, h: string | null) => { const x = richText(h); return x ? <span className="hc-box"><b>{t}</b>{x.length > 400 ? x.slice(0, 400) + "…" : x}</span> : null; };
  const card = (r: OrderRow) => (
    <>
      <span className="hc-r"><span>رمز المصنع</span><span className="num">{r.code ?? "—"}</span></span>
      <span className="hc-r"><span>تاريخ الطلبية</span><span className="num">{dshow(r.order_date)}</span></span>
      <span className="hc-r"><span>موعد التسليم</span><span className="num">{dshow(r.due_date)}</span></span>
      {box("التفاصيل", r.details)}{box("طلبية النجار", r.carpenter_details)}{box("طلبية القصيص", r.cutter_details)}
    </>
  );


  return (
    <>
      <PageHead title="سجل الطلبيات" sub="رقم الطلبية هو رقم طلبية الزبون. حط المؤشر على البيان بتطلعلك التفاصيل، وابعث الطلبية لسلة النجار أو القصيص من نفس السطر (بتنزل بمهامهم اليومية).">
        {ed ? <Link href="/orders/new" className="btn pri">＋ طلبية جديدة</Link> : null}
      </PageHead>

      <OrderSearch q={sp.q} hidden={{ stage: sp.stage, from: sp.from, to: sp.to, late: sp.late, all: sp.all }} placeholder="اكتب رقم الطلبية أو البيان أو الوسيط أو القماش…" />
      <form className="card" method="get">
        <div className="fl">
          {sp.q ? <input type="hidden" name="q" value={sp.q} /> : null}
          <select className="sel" name="stage" defaultValue={sp.stage ?? ""}>
            <option value="">المرحلة: الكل (النشطة)</option>
            <optgroup label="المرحلة">{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</optgroup>
            <optgroup label="حالة الطلبية">
              <option value="x:urgent">⚠ مستعجلة</option><option value="x:wood">جاهزة الخشب</option><option value="x:fabric">جاهزة القماش</option><option value="x:mfg">جاهزة التصنيع</option>
            </optgroup>
            <optgroup label="القماش">
              <option value="x:fab_todo">لسا ما تم طلب القماش</option><option value="x:fab_ordered">تم طلب القماش (بالطريق)</option><option value="x:fab_arrived">وصل القماش</option>
            </optgroup>
          </select>
          <label className="fld" style={{ flexDirection: "row", alignItems: "center" }}>من<input className="inp" type="date" name="from" defaultValue={sp.from} /></label>
          <label className="fld" style={{ flexDirection: "row", alignItems: "center" }}>إلى<input className="inp" type="date" name="to" defaultValue={sp.to} /></label>
          <label className="chk"><input type="checkbox" name="urgent" value="1" defaultChecked={sp.urgent === "1"} /> مستعجلة</label>
          <label className="chk"><input type="checkbox" name="late" value="1" defaultChecked={sp.late === "1"} /> متأخرة</label>
          <label className="chk"><input type="checkbox" name="all" value="1" defaultChecked={sp.all === "1"} /> يشمل المباعة</label>
          <Link href="/orders" className="btn sm">مسح</Link>
        </div>
      </form>

      <div className="osheet-wrap">
        <div className="rowb osheet-head"><b>{rows.length} طلبية</b><span className="sub">حرّك الجدول لليسار من الشريط تحت — رقم الطلبية بيضل ظاهر</span></div>
        {rows.length === 0 ? <Empty>لا توجد طلبيات {ed ? <Link href="/orders/new" style={{ color: "var(--br)", fontWeight: 700 }}>— أضف أول طلبية</Link> : null}</Empty> : (
          <HScroll className="osheet">
            <table className="xl">
              <thead><tr>
                <th>رقم الطلبية</th><th>تاريخ الطلبية</th><th>البيان</th><th>مستعجلة</th>
                <th>جاهزة الخشب</th><th>جاهزة القماش</th><th>جاهزة التصنيع</th>
                <th>سلة النجار</th><th>سلة القصيص</th>
                <th>رمز المصنع</th><th>نوع القماش</th><th>مورد القماش</th><th>القماش متوفر؟</th><th>موعد وصول القماش</th><th>استلام القماش</th>
                <th>تحميل الطلبية</th><th>بيع الطلبية</th><th>تاريخ التحميل</th><th>تاريخ البيع</th><th>موعد التسليم</th>
                <th>الوسيط</th><th>سعر البيع</th><th>المدفوع</th><th>المتبقي</th><th>المرحلة</th><th></th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} style={r.cancelled ? { opacity: 0.5 } : undefined}>
                    <td><Link href={`/orders/${r.id}`} style={{ fontWeight: 700, color: "var(--br)" }} className="num">{ono(r)}</Link></td>
                    <td className="num">{dshow(r.order_date)}</td>
                    <td className="wrap"><HoverCard big card={card(r)}><Link href={`/orders/${r.id}`}><b>{r.statement ?? "—"}</b></Link>{r.notes ? <span title="فيها ملاحظات"> 📝</span> : null}</HoverCard>{r.on_hold ? <div><Tag tone="er">⏸ واقفة: {r.hold_reason}</Tag></div> : null}</td>
                    <td><UrgentCell id={r.id} value={r.urgent} editable={ed} /></td>
                    <td>{flag(r, "wood_ready")}</td><td>{flag(r, "fabric_ready")}</td><td>{flag(r, "mfg_ready")}</td>
                    <td><BasketBtn id={r.id} kind="carp" sent={!!r.carp_sent_at} printed={!!r.carp_printed_at} ready={r.wood_ready === "yes"} editable={ed && !r.cancelled && !inShip.has(r.id)} /></td>
                    <td><BasketBtn id={r.id} kind="cut" sent={!!r.cut_sent_at} printed={!!r.cut_printed_at} ready={r.fabric_ready === "yes"} blocked={!r.cut_sent_at && !fabIn(r)} editable={ed && !r.cancelled && !inShip.has(r.id)} /></td>
                    <td className="num sub">{r.code ?? "—"}</td>
                    <td>{r.fabric_name ?? "—"}</td>
                    <td>{r.supplier_name ?? "—"}</td>
                    <td>{fabs.get(r.id) === "arrived" ? <Tag tone="ok">وصل ✓ متوفر</Tag> : fabs.get(r.id) === "ordered" ? <Tag tone="wn">انطلب · بالطريق</Tag> : fabs.get(r.id) === "todo" ? <Tag tone="er">غير متوفر · لسا ما انطلب</Tag> : r.fabric_available === "yes" ? <Tag tone="ok">متوفر</Tag> : r.fabric_available === "no" ? (["yes", "exist"].includes(r.fabric_received) ? <Tag tone="ok">وصل ✓ متوفر</Tag> : <Tag tone="er">غير متوفر</Tag>) : "—"}</td>
                    <td className="num">{r.fabric_available === "no" && !["yes", "exist"].includes(r.fabric_received) ? dshow(r.fabric_expected_date) : "—"}</td>
                    <td>{fabs.has(r.id) ? (fabs.get(r.id) === "arrived" ? <Tag tone="ok">نعم</Tag> : <Tag tone="er" >لا</Tag>) : flag(r, "fabric_received")}</td>
                    <td>{flag(r, "loaded")}</td><td>{flag(r, "sold")}</td>
                    <td className="num">{dshow(r.load_date)}</td>
                    <td className="num">{dshow(r.sale_date)}</td>
                    <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}{r.late ? " ⚠" : ""}</td>
                    <td>{r.cust_name ?? "—"}</td>
                    <td><Money v={r.sale_price} /></td>
                    <td><Money v={r.paid} /></td>
                    <td><Money v={r.remaining} className={r.remaining > 0 ? "late" : ""} /></td>
                    <td><StageTag stage={r.stage} /></td>
                    <td style={{ whiteSpace: "nowrap" }}>{ed ? <Link href={`/orders/${r.id}/edit`} className="btn sm">✎</Link> : null} <Link href={`/orders/${r.id}/print`} className="btn sm">🧾</Link></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: "#f7f1e6", fontWeight: 700 }}>
                  <td>المجموع</td><td colSpan={5}></td>
                  <td>{rows.filter((r) => r.mfg_ready === "yes").length} جاهزة</td><td colSpan={8}></td>
                  <td>{rows.filter((r) => r.loaded === "yes").length}</td><td>{rows.filter((r) => r.sold === "yes").length}</td><td colSpan={3}></td>
                  <td>{new Set(rows.map((r) => r.cust_name).filter(Boolean)).size} وسيط</td>
                  <td><Money v={sum("sale_price")} /></td>
                  <td><Money v={sum("paid")} /></td><td><Money v={sum("remaining")} /></td><td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </HScroll>
        )}
      </div>
    </>
  );
}
