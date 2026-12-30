import Link from "next/link";
import { NewOrderForm } from "@/components/new-order-form";
import { InvoiceLinesForm } from "@/components/fin-forms";
import { Empty, Money, PageHead, StageTag, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { nextOrderCode, type OrderRow } from "@/lib/data";
import { addDays, dshow, today, ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";

const VIEWS: [string, string][] = [["all", "فواتير الطلبيات"], ["open", "طلبيات غير مسدّدة"], ["paid", "طلبيات مسدّدة"], ["sales", "فواتير مبيعات (أصناف)"]];

export default async function Invoices({ searchParams }: { searchParams: Promise<{ v?: string; q?: string; from?: string; to?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const canNew = canEdit(me, "orders");
  const finEd = canEdit(me, "fin");
  const v = sp.v === "new" && canNew ? "new" : sp.v === "new-sale" && finEd ? "new-sale" : VIEWS.some(([k]) => k === sp.v) ? sp.v! : "all";
  const sb = await db();
  const nav = (
    <SubNav items={[
      ...VIEWS.map(([k, l]) => ({ href: `/finance/invoices?v=${k}`, label: l, on: v === k })),
      ...(finEd ? [{ href: "/finance/invoices?v=new-sale", label: "＋ فاتورة مبيعات", on: v === "new-sale", add: true }] : []),
      ...(canNew ? [{ href: "/finance/invoices?v=new", label: "＋ فاتورة طلبية", on: v === "new", add: true }] : []),
    ]} />
  );

  if (v === "new") {
    const [c, s, last] = await Promise.all([
      sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
      sb.from("kh_suppliers").select("id, name").eq("active", true).order("name"),
      nextOrderCode(today()),
    ]);
    const t = today();
    return (
      <>
        <PageHead title="فاتورة جديدة" sub="الفاتورة بتنعمل من تفاصيل الطلبية: الزبون، البيان، القماش، السعر والعربون. بعد الحفظ بتنفتح الطلبية وبتقدر تطبع فاتورتها." />
        {nav}
        <NewOrderForm customers={c.data ?? []} suppliers={s.data ?? []} todayStr={t} dueDefault={addDays(t, 21)} nextCode={last} />
      </>
    );
  }

  if (v === "new-sale") {
    const [c, it] = await Promise.all([sb.from("kh_customers").select("id, name, phone, city").order("name").limit(5000), sb.from("kh_products").select("id, name, unit, price, cost, pur_kind, code").eq("active", true).neq("kind", "purchase").order("name")]);
    return (
      <>
        <PageHead title="فاتورة مبيعات جديدة" sub="فاتورة بأكثر من صنف: الصنف، الكمية، الوحدة والسعر. القيد بينعمل لحاله: الزبون مدين والمبيعات دائن، والمقبوض الآن بيتسجّل بالصندوق." />
        {nav}
        <div className="card"><InvoiceLinesForm kind="sale" parties={(c.data ?? []).map((x) => ({ id: x.id, label: x.name, sub: [x.phone, x.city].filter(Boolean).join(" · ") }))} items={(it.data ?? []).map((x) => ({ ...x, price: Number(x.price), cost: Number(x.cost) }))} purKinds={{}} todayStr={today()} /></div>
      </>
    );
  }
  if (v === "sales") {
    let qs = sb.from("kh_sales").select("*, kh_customers(id, name)").order("sold_on", { ascending: false }).order("no", { ascending: false }).limit(1000);
    if (sp.from) qs = qs.gte("sold_on", sp.from);
    if (sp.to) qs = qs.lte("sold_on", sp.to);
    if (sp.q) qs = qs.ilike("description", `%${sp.q.replace(/[%,()]/g, "")}%`);
    const { data: sl } = await qs;
    const rs = sl ?? [];
    return (
      <>
        <PageHead title="فواتير المبيعات" sub="فواتير المبيعات بالأصناف (غير فواتير الطلبيات)." />
        {nav}
        <div className="card">
          <form method="get" className="filters">
            <input type="hidden" name="v" value="sales" />
            <label className="fld" style={{ flex: 1, minWidth: 220 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="البيان أو الصنف" /></label>
            <label className="fld">من تاريخ<input className="inp" type="date" name="from" defaultValue={sp.from} /></label>
            <label className="fld">إلى تاريخ<input className="inp" type="date" name="to" defaultValue={sp.to} /></label>
          </form>
          {rs.length === 0 ? <Empty>ما في فواتير مبيعات</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>#</th><th>التاريخ</th><th>الزبون</th><th>البيان</th><th>الإجمالي</th><th>المقبوض</th><th>الباقي</th><th></th></tr></thead>
              <tbody>{rs.map((r) => { const c = r.kh_customers as { id: string; name: string } | null; const rem = Number(r.amount) - Number(r.paid); return (
                <tr key={r.id}><td className="num"><b>{r.no}</b></td><td className="num">{dshow(r.sold_on)}</td><td>{c?.name ?? "زبون نقدي"}</td><td>{r.description}</td>
                  <td><Money v={r.amount} /></td><td><Money v={r.paid} /></td><td>{rem < 0.01 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={rem} className="late" />}</td>
                  <td><Link href={`/finance/invoices/sale/${r.id}`} className="btn sm">عرض / طباعة</Link></td></tr>
              ); })}</tbody>
              <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع ({rs.length})</td><td><Money v={rs.reduce((a, r) => a + Number(r.amount), 0)} /></td><td><Money v={rs.reduce((a, r) => a + Number(r.paid), 0)} /></td><td><Money v={rs.reduce((a, r) => a + Math.max(0, Number(r.amount) - Number(r.paid)), 0)} /></td><td></td></tr></tfoot>
            </table></div>
          )}
        </div>
      </>
    );
  }
  let q = sb.from("kh_orders_v").select("*").eq("cancelled", false).gt("sale_price", 0).order("no", { ascending: false }).limit(1000);
  if (v === "open") q = q.gt("remaining", 0);
  if (v === "paid") q = q.lte("remaining", 0);
  if (sp.from) q = q.gte("order_date", sp.from);
  if (sp.to) q = q.lte("order_date", sp.to);
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`code.ilike.%${s}%,cust_name.ilike.%${s}%,statement.ilike.%${s}%`); }
  const { data } = await q;
  const rows = (data ?? []) as OrderRow[];
  return (
    <>
      <PageHead title="الفواتير" sub="فواتير الطلبيات (كل طلبية بسعر بيع)، وفواتير المبيعات بالأصناف من «فواتير مبيعات»." />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <input type="hidden" name="v" value={v} />
          <label className="fld" style={{ flex: 1, minWidth: 220 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="رقم الفاتورة، الزبون أو البيان" /></label>
          <label className="fld">من تاريخ<input className="inp" type="date" name="from" defaultValue={sp.from} /></label>
          <label className="fld">إلى تاريخ<input className="inp" type="date" name="to" defaultValue={sp.to} /></label>
          {sp.q || sp.from || sp.to ? <Link href={`/finance/invoices?v=${v}`} className="btn">مسح</Link> : null}
        </form>
        {rows.length === 0 ? <Empty>ما في فواتير</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الفاتورة</th><th>الزبون</th><th>البيان</th><th>التاريخ</th><th>المرحلة</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="num"><Link href={`/orders/${r.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{ono(r)}</Link></td>
                <td>{r.customer_id ? <Link href={`/customers/${r.customer_id}`}>{r.cust_name}</Link> : r.cust_name ?? "—"}</td>
                <td>{r.statement}</td>
                <td className="num">{dshow(r.sale_date ?? r.order_date)}</td><td><StageTag stage={r.stage} /></td>
                <td><Money v={r.sale_price} /></td><td><Money v={r.paid} /></td>
                <td>{r.remaining < 1 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={r.remaining} className="late" />}</td>
                <td style={{ whiteSpace: "nowrap" }}><Link href={`/orders/${r.id}/print?doc=invoice`} className="btn sm">🖨 طباعة</Link></td>
              </tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={5}>المجموع ({rows.length} فاتورة)</td><td><Money v={rows.reduce((a, r) => a + Number(r.sale_price), 0)} /></td><td><Money v={rows.reduce((a, r) => a + Number(r.paid), 0)} /></td><td><Money v={rows.reduce((a, r) => a + Math.max(0, Number(r.remaining)), 0)} /></td><td></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
