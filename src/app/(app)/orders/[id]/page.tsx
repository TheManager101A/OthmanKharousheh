import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { FlagCell, UrgentCell } from "@/components/order-cells";
import { DeptProgress } from "@/components/dept-progress";
import { PaymentForm } from "@/components/payment-form";
import { ChequeTag, Empty, Money, Opts, PrioTag, StageTag, Tag, TicketTag } from "@/components/ui";
import { canAppr, canEdit, canView, requireModule } from "@/lib/auth";
import { lookups, vatRates, type OrderRow } from "@/lib/data";
import { dshow, dtshow, splitVat, today } from "@/lib/format";
import { DEPTS, FLAG_COLS, PAY_METHODS, PRIORITY, REGIONS, STAGES, TYPES, typeLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addDept, addItem, addNote, deleteOrder, removeDept, removeItem, setField, updateOrder } from "../actions";

const FLOW: string[] = ["new", "fabric_wait", "production", "ready", "loaded", "sold"];

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const me = await requireModule("orders");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  const [items, pays, log, tickets, lk, vat] = await Promise.all([
    sb.from("kh_order_items").select("*").eq("order_id", id).order("sort"),
    sb.from("kh_payments").select("*").eq("order_id", id).order("paid_on"),
    sb.from("kh_order_log").select("*").eq("order_id", id).order("created_at", { ascending: false }).limit(100),
    canView(me, "support") ? sb.from("kh_tickets").select("id, no, title, status, created_at").eq("order_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] as { id: string; no: number; title: string; status: string; created_at: string }[] }),
    lookups(),
    vatRates(),
  ]);
  const ed = canEdit(me, "orders");
  const rate = o.region === "i" ? vat.i : vat.w;
  const { net, vat: vatAmt } = splitVat(Number(o.sale_price), rate);
  const si = FLOW.indexOf(o.stage);
  const t = today();
  const cancelAction = async () => { "use server"; await setField(id, "cancelled", String(!o.cancelled)); };

  return (
    <>
      {sp.created ? <div className="msg-ok">✓ أُنشئت الطلبية {o.code}. تقدر تطبع الفاتورة أو ورقة التصنيع من الأزرار تحت.</div> : null}
      <div className="ph">
        <div>
          <h1 className="num" style={{ textAlign: "start" }}>{o.code} <span className="sub">#{o.no}</span></h1>
          <p>{typeLabel(o.type)} · {o.statement} · {o.cust_name ?? "بدون زبون"}{o.cust_phone ? ` · ${o.cust_phone}` : ""} · {REGIONS[o.region]?.label}</p>
        </div>
        <div className="acts">
          <StageTag stage={o.stage} /><PrioTag p={o.priority} />{o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}{o.late ? <Tag tone="er">متأخرة ⚠</Tag> : null}
          <Link href={`/orders/${id}/print?doc=invoice`} className="btn pri">🧾 الفاتورة</Link>
          <Link href={`/orders/${id}/print?doc=work`} className="btn gold">🪚 ورقة التصنيع</Link>
          {canView(me, "support") ? <Link href={`/support/new?order=${id}`} className="btn">🎧 تذكرة دعم</Link> : null}
        </div>
      </div>

      <div className="steps">{FLOW.map((k, i) => <span key={k} className={o.cancelled ? "" : i < si ? "done" : i === si ? "on" : ""}>{STAGES.find((s) => s.key === k)!.label}</span>)}</div>

      <div className="card">
        <div className="hd"><h2>حالة الطلبية (أعمدة الإكسل)</h2><span className="sub">التغيير بيتسجّل تلقائياً في السجل</span></div>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
          {FLAG_COLS.map((c) => (
            <label key={c.key} className="fld">{c.label}
              <FlagCell id={id} field={c.key} kind={c.kind} value={String(o[c.key as keyof OrderRow])} editable={ed || (c.key === "loaded" && (canEdit(me, "inv") || canEdit(me, "deliv")))} />
            </label>
          ))}
          <label className="fld">مستعجلة<UrgentCell id={id} value={o.urgent} editable={ed} /></label>
        </div>
      </div>

      <div className="card">
        <div className="hd"><h2>توزيع الأقسام والتقدم — الكلي {o.progress}%</h2>
          <span className="acts">
            {ed ? <form action={addDept} className="fl"><input type="hidden" name="id" value={id} /><select className="sel" name="dept" style={{ height: 32 }}><Opts empty="＋ إضافة قسم" list={DEPTS.filter((d) => !(d.key in (o.depts ?? {}))).map((d) => [d.key, d.label])} /></select><button className="btn sm">إضافة</button></form> : null}
            {Object.keys(o.depts ?? {}).length ? <Link href={`/production/ticket/${id}`} className="btn sm gold">🎫 تذاكر الأقسام</Link> : null}
          </span>
        </div>
        {Object.keys(o.depts ?? {}).length === 0 ? <Empty>لم تُوزّع على الأقسام بعد</Empty> : (
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))" }}>
            {DEPTS.filter((d) => d.key in o.depts).map((d) => (
              <div key={d.key} style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8, background: "#fff" }}>
                <div className="rowb"><b style={{ fontSize: 13.5 }}>{d.label} <span className="sub">({d.weight}%)</span></b>
                  {ed ? <form action={removeDept}><input type="hidden" name="id" value={id} /><input type="hidden" name="dept" value={d.key} /><ConfirmButton message="إزالة القسم من الطلبية؟">✕</ConfirmButton></form> : null}</div>
                <DeptProgress orderId={id} dept={d.key} value={Number(o.depts[d.key])} editable={canEdit(me, "prod") || ed} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid g21">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div className="card">
            <div className="hd"><h2>بيانات الطلبية</h2></div>
            <div className="frm">
              <div className="fld">تاريخ الطلبية<b className="num" style={{ color: "var(--tx)" }}>{dshow(o.order_date)}</b></div>
              <div className="fld">موعد التسليم<b className={`num${o.late ? " late" : ""}`}>{dshow(o.due_date)}</b></div>
              <div className="fld">الورشة<b style={{ color: "var(--tx)" }}>{o.workshop_name ?? "—"}</b></div>
              <div className="fld">القماش<b style={{ color: "var(--tx)" }}>{o.fabric_name ?? "—"}{o.supplier_name ? ` · ${o.supplier_name}` : ""}</b></div>
              <div className="fld">تاريخ طلب القماش<b className="num" style={{ color: "var(--tx)" }}>{dshow(o.fabric_order_date)}</b></div>
              <div className="fld">المخزن<b style={{ color: "var(--tx)" }}>{o.warehouse_name ?? "—"}{o.wh_received_at ? ` · استُلمت ${dtshow(o.wh_received_at)}` : ""}</b></div>
              <div className="fld">تاريخ التحميل<b className="num" style={{ color: "var(--tx)" }}>{dshow(o.load_date)}</b></div>
              <div className="fld">تاريخ البيع<b className="num" style={{ color: "var(--tx)" }}>{dshow(o.sale_date)}</b></div>
            </div>
            {o.details ? <div style={{ background: "var(--bg)", borderRadius: 10, padding: 12, whiteSpace: "pre-wrap" }}>{o.details}</div> : null}
            {o.notes ? <div className="sub">ملاحظات: {o.notes}</div> : null}
            {ed ? (
              <details className="box">
                <summary>✎ تعديل بيانات الطلبية</summary>
                <ActionForm action={updateOrder} style={{ marginTop: 12 }}>
                  <input type="hidden" name="id" value={id} />
                  <div className="frm">
                    <label className="fld">رمز الطلبية<input className="inp" name="code" defaultValue={o.code ?? ""} dir="ltr" /></label>
                    <label className="fld">تاريخ الطلبية<input className="inp" type="date" name="order_date" defaultValue={o.order_date} /></label>
                    <label className="fld">الزبون<select className="sel" name="customer_id" defaultValue={o.customer_id ?? ""}><Opts empty="—" list={lk.customers.map((c) => [c.id, c.name])} /></select></label>
                    <label className="fld">نوع الطلبية<select className="sel" name="type" defaultValue={o.type}><Opts list={TYPES.map((t) => [t.key, t.label])} /></select></label>
                    <label className="fld">الأولوية<select className="sel" name="priority" defaultValue={o.priority}><Opts list={Object.entries(PRIORITY).map(([k, v]) => [k, v.label])} /></select></label>
                    <label className="fld">المنطقة<select className="sel" name="region" defaultValue={o.region}><option value="w">الضفة الغربية</option><option value="i">الداخل</option></select></label>
                    <label className="fld full">البيان<input className="inp" name="statement" defaultValue={o.statement ?? ""} /></label>
                    <label className="fld full">الطلبية (التفاصيل)<textarea name="details" defaultValue={o.details ?? ""} /></label>
                    <label className="fld">اسم القماش<input className="inp" name="fabric_name" defaultValue={o.fabric_name ?? ""} /></label>
                    <label className="fld">المورد<select className="sel" name="fabric_supplier_id" defaultValue={o.fabric_supplier_id ?? ""}><Opts empty="—" list={lk.suppliers.map((s) => [s.id, s.name])} /></select></label>
                    <label className="fld">تاريخ طلب القماش<input className="inp" type="date" name="fabric_order_date" defaultValue={o.fabric_order_date ?? ""} /></label>
                    <label className="fld">الورشة<select className="sel" name="workshop_id" defaultValue={o.workshop_id ?? ""}><Opts empty="—" list={lk.workshops.map((w) => [w.id, w.name])} /></select></label>
                    <label className="fld">سعر البيع ₪<input className="inp" type="number" min="0" step="any" name="sale_price" defaultValue={o.sale_price} /></label>
                    <label className="fld">موعد التسليم<input className="inp" type="date" name="due_date" defaultValue={o.due_date ?? ""} /></label>
                    <label className="fld">تاريخ التحميل<input className="inp" type="date" name="load_date" defaultValue={o.load_date ?? ""} /></label>
                    <label className="fld">تاريخ البيع<input className="inp" type="date" name="sale_date" defaultValue={o.sale_date ?? ""} /></label>
                    <label className="fld">المخزن<select className="sel" name="warehouse_id" defaultValue={o.warehouse_id ?? ""}><Opts empty="—" list={lk.warehouses.map((w) => [w.id, w.name])} /></select></label>
                    <label className="chk" style={{ alignSelf: "end", paddingBottom: 8 }}><input type="checkbox" name="urgent" defaultChecked={o.urgent} /> مستعجلة</label>
                    <label className="fld full">ملاحظات<textarea name="notes" defaultValue={o.notes ?? ""} /></label>
                  </div>
                  <Submit>حفظ التعديلات</Submit>
                </ActionForm>
              </details>
            ) : null}
          </div>

          <div className="card">
            <h2>بنود الطلبية</h2>
            {(items.data ?? []).length === 0 ? <Empty>لا بنود — السعر مسجّل كإجمالي</Empty> : (
              <div className="tw"><table><thead><tr><th>البند</th><th>الكمية</th><th>سعر الوحدة</th><th>المجموع</th><th></th></tr></thead><tbody>
                {(items.data ?? []).map((i) => (
                  <tr key={i.id}><td><b>{i.name}</b>{i.spec ? <div className="sub">{i.spec}</div> : null}</td><td className="num">{Number(i.qty)}</td><td><Money v={i.price} /></td><td><Money v={Number(i.qty) * Number(i.price)} /></td>
                    <td>{ed ? <form action={removeItem}><input type="hidden" name="id" value={id} /><input type="hidden" name="item" value={i.id} /><ConfirmButton message="حذف البند؟">✕</ConfirmButton></form> : null}</td></tr>
                ))}
              </tbody></table></div>
            )}
            {ed ? (
              <details className="box"><summary>＋ إضافة بند</summary>
                <ActionForm action={addItem} resetOnOk style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={id} />
                  <div className="frm">
                    <label className="fld">الاسم<input className="inp" name="name" required /></label>
                    <label className="fld">المواصفات<input className="inp" name="spec" /></label>
                    <label className="fld">الكمية<input className="inp" type="number" name="qty" min="1" step="any" defaultValue={1} /></label>
                    <label className="fld">السعر ₪<input className="inp" type="number" name="price" min="0" step="any" defaultValue={0} /></label>
                    <label className="chk"><input type="checkbox" name="add_to_price" defaultChecked /> حدّث سعر البيع ليساوي مجموع البنود</label>
                  </div>
                  <Submit>إضافة</Submit>
                </ActionForm>
              </details>
            ) : null}
          </div>

          <div className="card">
            <h2>السجل والملاحظات</h2>
            <ActionForm action={addNote} resetOnOk>
              <input type="hidden" name="id" value={id} />
              <div className="fl"><input className="inp" style={{ flex: 1 }} name="text" placeholder="اكتب ملاحظة أو متابعة…" /><Submit className="btn">إضافة</Submit></div>
            </ActionForm>
            <div className="timeline">
              {(log.data ?? []).map((l) => <div key={l.id}><b>{l.staff_name}</b> <span className="sub num">{dtshow(l.created_at)}</span><div>{l.text}</div></div>)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div className="card" style={{ background: "var(--side)" }}>
            <h2>الحساب</h2>
            <div className="rowb"><span className="sub">الصافي قبل الضريبة</span><Money v={net} /></div>
            <div className="rowb"><span className="sub">الضريبة {rate}%</span><Money v={vatAmt} /></div>
            <div className="rowb"><b>سعر البيع</b><b><Money v={o.sale_price} /></b></div>
            <div className="rowb"><span>المدفوع</span><Money v={o.paid} className="" /></div>
            <div className="rowb" style={{ background: "#fff", borderRadius: 10, padding: "8px 12px" }}><b>المتبقي</b><b style={{ color: o.remaining > 0 ? "var(--er)" : "var(--ok)" }}><Money v={o.remaining} /></b></div>
          </div>
          <div className="card">
            <h2>الدفعات</h2>
            {(pays.data ?? []).length === 0 ? <span className="sub">لا دفعات</span> : (pays.data ?? []).map((p) => (
              <div key={p.id} className="rowb" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
                <span>{dshow(p.paid_on)} · {PAY_METHODS[p.method]}{p.cheque_no ? ` #${p.cheque_no}` : ""} {p.cheque_status ? <ChequeTag s={p.cheque_status} /> : null}{p.note ? <span className="sub"> · {p.note}</span> : null}</span>
                <b><Money v={p.amount} /></b>
              </div>
            ))}
            {(canEdit(me, "orders") || canEdit(me, "fin")) ? <details className="box"><summary>＋ تسجيل دفعة</summary><div style={{ marginTop: 10 }}><PaymentForm orderId={id} customerId={o.customer_id} remaining={o.remaining} todayStr={t} /></div></details> : null}
          </div>
          {canView(me, "support") ? (
            <div className="card">
              <div className="hd"><h2>تذاكر الدعم</h2><Link href={`/support/new?order=${id}`} className="btn sm">＋</Link></div>
              {(tickets.data ?? []).length === 0 ? <span className="sub">لا تذاكر</span> : (tickets.data ?? []).map((k) => (
                <Link key={k.id} href={`/support/${k.id}`} className="rowb"><span>#{k.no} {k.title}</span><TicketTag s={k.status} /></Link>
              ))}
            </div>
          ) : null}
          {ed ? (
            <div className="card">
              <h2>إجراءات</h2>
              <form action={cancelAction}><button className="btn dng" style={{ width: "100%" }}>{o.cancelled ? "↺ إلغاء الإلغاء" : "⨯ إلغاء الطلبية"}</button></form>
              {canAppr(me, "orders") ? <form action={deleteOrder}><input type="hidden" name="id" value={id} /><ConfirmButton className="btn dng" message="حذف الطلبية نهائياً مع بنودها وسجلها؟ لا يمكن التراجع.">🗑 حذف نهائي</ConfirmButton></form> : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
