import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, Opts, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { PURCHASE_KINDS, supplierKind } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addPurchase } from "../actions";

export default async function Purchases({ searchParams }: { searchParams: Promise<{ v?: string; supplier?: string; kind?: string; from?: string; to?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : sp.v === "open" ? "open" : "list";
  const sb = await db();
  const nav = (
    <SubNav items={[
      { href: "/finance/purchases", label: "عرض المشتريات", on: v === "list" },
      { href: "/finance/purchases?v=open", label: "غير المسدّدة للموردين", on: v === "open" },
      ...(ed ? [{ href: "/finance/purchases?v=new", label: "＋ فاتورة مشتريات جديدة", on: v === "new", add: true }] : []),
    ]} />
  );
  const { data: sups } = await sb.from("kh_suppliers").select("id, name, kind, active").order("name");
  if (v === "new") {
    const { data: orders } = await sb.from("kh_orders").select("id, code, statement").eq("cancelled", false).neq("sold", "yes").order("no", { ascending: false }).limit(400);
    return (
      <>
        <PageHead title="فاتورة مشتريات جديدة" sub="سجّل فاتورة المورد: المبلغ الكلي وشو دفعت منه هلأ. الباقي بيضل مستحق للمورد لحد ما تسدّده." />
        {nav}
        <div className="card" style={{ maxWidth: 860 }}>
          <ActionForm action={addPurchase} resetOnOk>
            <div className="frm">
              <label className="fld">المورد<select className="sel" name="supplier_id" defaultValue={sp.supplier ?? ""}><option value="">—</option>{(sups ?? []).filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name} ({supplierKind(s.kind)})</option>)}</select></label>
              <label className="fld">نوع المشتريات<select className="sel" name="kind"><Opts list={Object.entries(PURCHASE_KINDS)} /></select></label>
              <label className="fld full">البيان<input className="inp" name="description" required placeholder="مثال: 40 م قماش مخمل رمادي" /></label>
              <label className="fld">المبلغ الكلي ₪<input className="inp" type="number" name="amount" min="0" step="any" required /></label>
              <label className="fld">المدفوع الآن ₪<input className="inp" type="number" name="paid" min="0" step="any" defaultValue={0} /></label>
              <label className="fld">التاريخ<input className="inp" type="date" name="bought_on" defaultValue={today()} /></label>
              <label className="fld">لطلبية (اختياري)<select className="sel" name="order_id"><Opts empty="—" list={(orders ?? []).map((o) => [o.id, `${o.code} — ${o.statement ?? ""}`])} /></select></label>
            </div>
            <Submit>حفظ الفاتورة</Submit>
          </ActionForm>
        </div>
      </>
    );
  }
  let q = sb.from("kh_purchases").select("*, kh_suppliers(id, name), kh_orders(code)").order("bought_on", { ascending: false }).limit(1000);
  if (sp.supplier) q = q.eq("supplier_id", sp.supplier);
  if (sp.kind) q = q.eq("kind", sp.kind);
  if (sp.from) q = q.gte("bought_on", sp.from);
  if (sp.to) q = q.lte("bought_on", sp.to);
  const { data } = await q;
  const rows = (data ?? []).filter((p) => v !== "open" || Number(p.amount) - Number(p.paid) > 0.01);
  return (
    <>
      <PageHead title="المشتريات" />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          {v === "open" ? <input type="hidden" name="v" value="open" /> : null}
          <label className="fld">المورد<select className="sel" name="supplier" defaultValue={sp.supplier ?? ""}><Opts empty="كل الموردين" list={(sups ?? []).map((s) => [s.id, s.name])} /></select></label>
          <label className="fld">النوع<select className="sel" name="kind" defaultValue={sp.kind ?? ""}><Opts empty="كل الأنواع" list={Object.entries(PURCHASE_KINDS)} /></select></label>
          <label className="fld">من<input className="inp" type="date" name="from" defaultValue={sp.from} /></label>
          <label className="fld">إلى<input className="inp" type="date" name="to" defaultValue={sp.to} /></label>
          <button className="btn">تصفية</button>
        </form>
        {rows.length === 0 ? <Empty>ما في مشتريات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>#</th><th>التاريخ</th><th>المورد</th><th>النوع</th><th>البيان</th><th>المبلغ</th><th>المدفوع</th><th>المتبقي</th><th></th></tr></thead>
            <tbody>{rows.map((p) => {
              const rem = Number(p.amount) - Number(p.paid);
              const s = p.kh_suppliers as { id: string; name: string } | null;
              return (
                <tr key={p.id} className="clk"><td className="num">{p.no}</td><td className="num">{dshow(p.bought_on)}</td><td>{s ? <Link href={`/finance/suppliers/${s.id}`}>{s.name}</Link> : "—"}</td><td><Tag tone="mu">{PURCHASE_KINDS[p.kind] ?? p.kind}</Tag></td>
                  <td>{p.description}{(p.kh_orders as { code: string } | null)?.code ? <div className="sub num" style={{ textAlign: "start" }}>طلبية {(p.kh_orders as { code: string }).code}</div> : null}</td>
                  <td><Money v={p.amount} /></td><td><Money v={p.paid} /></td><td>{rem < 0.01 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={rem} className="late" />}</td>
                  <td><Link href={`/finance/purchases/${p.id}`} className="btn sm">عرض</Link></td></tr>
              );
            })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={5}>المجموع</td><td><Money v={rows.reduce((a, p) => a + Number(p.amount), 0)} /></td><td><Money v={rows.reduce((a, p) => a + Number(p.paid), 0)} /></td><td><Money v={rows.reduce((a, p) => a + Number(p.amount) - Number(p.paid), 0)} /></td><td></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
