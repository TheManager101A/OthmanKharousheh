import Link from "next/link";
import { NewOrderForm } from "@/components/new-order-form";
import { Empty, Money, PageHead, StageTag, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { addDays, dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

const VIEWS: [string, string][] = [["all", "جميع الفواتير"], ["open", "غير المسدّدة"], ["paid", "المسدّدة"]];

export default async function Invoices({ searchParams }: { searchParams: Promise<{ v?: string; q?: string; from?: string; to?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const canNew = canEdit(me, "orders");
  const v = sp.v === "new" && canNew ? "new" : VIEWS.some(([k]) => k === sp.v) ? sp.v! : "all";
  const sb = await db();
  const nav = (
    <SubNav items={[
      ...VIEWS.map(([k, l]) => ({ href: `/finance/invoices?v=${k}`, label: l, on: v === k })),
      ...(canNew ? [{ href: "/finance/invoices?v=new", label: "＋ فاتورة جديدة", on: v === "new", add: true }] : []),
    ]} />
  );

  if (v === "new") {
    const [c, s, last] = await Promise.all([
      sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
      sb.from("kh_suppliers").select("id, name").eq("active", true).order("name"),
      sb.from("kh_orders").select("no").order("no", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const t = today();
    return (
      <>
        <PageHead title="فاتورة جديدة" sub="الفاتورة بتنعمل من تفاصيل الطلبية: الزبون، البيان، القماش، السعر والعربون. بعد الحفظ بتنفتح الطلبية وبتقدر تطبع فاتورتها." />
        {nav}
        <NewOrderForm customers={c.data ?? []} suppliers={s.data ?? []} todayStr={t} dueDefault={addDays(t, 21)} nextNo={(last.data?.no ?? 0) + 1} />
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
      <PageHead title="الفواتير" sub="كل طلبية بسعر بيع إلها فاتورة قابلة للطباعة فيها كل مدخلات الطلبية." />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <input type="hidden" name="v" value={v} />
          <label className="fld" style={{ flex: 1, minWidth: 220 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="رقم الفاتورة، الزبون أو البيان" /></label>
          <label className="fld">من تاريخ<input className="inp" type="date" name="from" defaultValue={sp.from} /></label>
          <label className="fld">إلى تاريخ<input className="inp" type="date" name="to" defaultValue={sp.to} /></label>
          <button className="btn">تصفية</button>
          {sp.q || sp.from || sp.to ? <Link href={`/finance/invoices?v=${v}`} className="btn">مسح</Link> : null}
        </form>
        {rows.length === 0 ? <Empty>ما في فواتير</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الفاتورة</th><th>الزبون</th><th>البيان</th><th>التاريخ</th><th>المرحلة</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="num"><Link href={`/orders/${r.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td>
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
