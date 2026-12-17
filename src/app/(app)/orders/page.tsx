import Link from "next/link";
import { FlagCell, UrgentCell } from "@/components/order-cells";
import { Empty, Money, Opts, PageHead, PrioTag, StageTag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups, type OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { FLAG_COLS, STAGES, TYPES, typeLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

type SP = Promise<Record<string, string | undefined>>;

export default async function OrdersSheet({ searchParams }: { searchParams: SP }) {
  const me = await requireModule("orders");
  const sp = await searchParams;
  const ed = canEdit(me, "orders");
  const sb = await db();
  let q = sb.from("kh_orders_v").select("*").order("no", { ascending: false }).limit(600);
  if (sp.stage) q = q.eq("stage", sp.stage);
  else if (sp.all !== "1") q = q.not("stage", "in", "(sold,cancelled)");
  if (sp.type) q = q.eq("type", sp.type);
  if (sp.urgent === "1") q = q.eq("urgent", true);
  if (sp.late === "1") q = q.eq("late", true);
  if (sp.from) q = q.gte("order_date", sp.from);
  if (sp.to) q = q.lte("order_date", sp.to);
  if (sp.q) {
    const t = sp.q.replace(/[%,()]/g, " ").trim();
    q = q.or(`code.ilike.%${t}%,statement.ilike.%${t}%,details.ilike.%${t}%,cust_name.ilike.%${t}%,fabric_name.ilike.%${t}%`);
  }
  const [{ data }, lk] = await Promise.all([q, lookups()]);
  const rows = (data ?? []) as OrderRow[];
  const ws = lk.workshops.filter((w) => w.active).map((w) => ({ id: w.id, name: w.name }));
  const yes = (k: keyof OrderRow) => rows.filter((r) => r[k] === "yes").length;
  const flag = (r: OrderRow, key: string) => {
    const c = FLAG_COLS.find((x) => x.key === key)!;
    return <FlagCell id={r.id} field={key} kind={c.kind} value={String(r[key as keyof OrderRow])} editable={ed || (key === "loaded" && me.perms.inv !== "n" && me.perms.inv !== "v")} />;
  };

  return (
    <>
      <PageHead title="سجل الطلبيات" sub="نفس أعمدة ملف الإكسل بالترتيب. غيّر الحالة من الخلية الملوّنة مباشرة، وكل تغيير بيتسجّل في سجل الطلبية باسمك.">
        {ed ? <Link href="/orders/new" className="btn pri">＋ طلبية جديدة</Link> : null}
      </PageHead>

      <form className="card" method="get">
        <div className="fl">
          <input className="inp" style={{ flex: "1 1 200px" }} name="q" defaultValue={sp.q} placeholder="بحث: رمز، بيان، زبون، قماش…" />
          <select className="sel" name="stage" defaultValue={sp.stage ?? ""}><Opts empty="المرحلة: الكل (النشطة)" list={STAGES.map((s) => [s.key, s.label])} /></select>
          <select className="sel" name="type" defaultValue={sp.type ?? ""}><Opts empty="النوع: الكل" list={TYPES.map((t) => [t.key, t.label])} /></select>
          <label className="fld" style={{ flexDirection: "row", alignItems: "center" }}>من<input className="inp" type="date" name="from" defaultValue={sp.from} /></label>
          <label className="fld" style={{ flexDirection: "row", alignItems: "center" }}>إلى<input className="inp" type="date" name="to" defaultValue={sp.to} /></label>
          <label className="chk"><input type="checkbox" name="urgent" value="1" defaultChecked={sp.urgent === "1"} /> مستعجلة</label>
          <label className="chk"><input type="checkbox" name="late" value="1" defaultChecked={sp.late === "1"} /> متأخرة</label>
          <label className="chk"><input type="checkbox" name="all" value="1" defaultChecked={sp.all === "1"} /> يشمل المباعة</label>
          <button className="btn">تصفية</button>
          <Link href="/orders" className="btn sm">مسح</Link>
        </div>
      </form>

      <div className="card" style={{ padding: 10 }}>
        <div className="rowb" style={{ padding: "0 6px" }}><b>{rows.length} طلبية</b><span className="sub">اضغط على رقم الطلبية لفتح التفاصيل الكاملة</span></div>
        {rows.length === 0 ? <Empty>لا توجد طلبيات مطابقة</Empty> : (
          <div className="tw" style={{ maxHeight: "70vh" }}>
            <table className="xl">
              <thead><tr>
                <th>رقم</th><th>تاريخ الطلبية</th><th>البيان</th>
                <th>جاهزة الخشب</th><th>جاهزة القماش</th><th>جاهزة التصنيع</th><th>مستعجلة</th>
                <th>الطلبية</th><th>رمز الطلبية</th><th>مطلوب قماش</th><th>اسم القماش</th><th>اسم المورد</th><th>تاريخ طلب القماش</th><th>استلام القماش</th>
                <th>طلبية لمهدي</th><th>طلبية لأبو ناصر</th><th>استلم قماشها؟</th><th>قماش مرتجع</th><th>تحميل الطلبية</th><th>بيع الطلبية</th>
                <th>سعر البيع</th><th>تاريخ التحميل</th><th>تاريخ البيع</th><th>اسم العميل</th><th>موعد التسليم</th><th>النوع</th><th>الأولوية</th><th>التقدم</th><th>المرحلة</th><th>المتبقي</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} style={r.cancelled ? { opacity: 0.5 } : undefined}>
                    <td><Link href={`/orders/${r.id}`} style={{ fontWeight: 700, color: "var(--br)" }} className="num">{r.no}</Link></td>
                    <td className="num">{dshow(r.order_date)}</td>
                    <td className="wrap"><Link href={`/orders/${r.id}`}><b>{r.statement ?? "—"}</b></Link></td>
                    <td>{flag(r, "wood_ready")}</td><td>{flag(r, "fabric_ready")}</td><td>{flag(r, "mfg_ready")}</td>
                    <td><UrgentCell id={r.id} value={r.urgent} editable={ed} /></td>
                    <td className="wrap sub">{r.details ?? "—"}</td>
                    <td className="num"><b>{r.code ?? "—"}</b></td>
                    <td>{flag(r, "fabric_needed")}</td>
                    <td>{r.fabric_name ?? "—"}</td>
                    <td>{r.supplier_name ?? "—"}</td>
                    <td className="num">{dshow(r.fabric_order_date)}</td>
                    <td>{flag(r, "fabric_received")}</td>
                    <td>{flag(r, "for_mahdi")}</td><td>{flag(r, "for_abu_nasser")}</td>
                    <td>{flag(r, "fabric_got")}</td><td>{flag(r, "fabric_returned")}</td>
                    <td>{flag(r, "loaded")}</td><td>{flag(r, "sold")}</td>
                    <td><Money v={r.sale_price} /></td>
                    <td className="num">{dshow(r.load_date)}</td>
                    <td className="num">{dshow(r.sale_date)}</td>
                    <td>{r.cust_name ?? "—"}</td>
                    <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}{r.late ? " ⚠" : ""}</td>
                    <td>{typeLabel(r.type)}</td>
                    <td><PrioTag p={r.priority} /></td>
                    <td className="num">{r.progress}%</td>
                    <td><StageTag stage={r.stage} /></td>
                    <td><Money v={r.remaining} className={r.remaining > 0 ? "late" : ""} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: "#f7f1e6", fontWeight: 700 }}>
                  <td>Total</td><td colSpan={4}></td>
                  <td>{yes("mfg_ready")} جاهزة</td><td colSpan={12}></td>
                  <td>{yes("loaded")} محمّلة</td><td>{yes("sold")} مباعة</td>
                  <td><Money v={rows.reduce((a, r) => a + Number(r.sale_price), 0)} /></td>
                  <td colSpan={2}></td><td>{new Set(rows.map((r) => r.cust_name).filter(Boolean)).size} عميل</td><td colSpan={5}></td>
                  <td><Money v={rows.reduce((a, r) => a + Number(r.remaining), 0)} /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
