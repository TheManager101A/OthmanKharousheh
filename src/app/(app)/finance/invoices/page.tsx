import Link from "next/link";
import { Empty, Money, Opts, PageHead, StageTag, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function Invoices({ searchParams }: { searchParams: Promise<{ st?: string; q?: string; from?: string; to?: string }> }) {
  await requireModule("fin");
  const sp = await searchParams;
  const sb = await db();
  let q = sb.from("kh_orders_v").select("*").eq("cancelled", false).gt("sale_price", 0).order("no", { ascending: false }).limit(500);
  if (sp.st === "open") q = q.gt("remaining", 0);
  if (sp.st === "paid") q = q.eq("remaining", 0);
  if (sp.st === "sold") q = q.eq("sold", "yes");
  if (sp.from) q = q.gte("order_date", sp.from);
  if (sp.to) q = q.lte("order_date", sp.to);
  if (sp.q) q = q.or(`code.ilike.%${sp.q}%,cust_name.ilike.%${sp.q}%`);
  const { data } = await q;
  const rows = (data ?? []) as OrderRow[];
  return (
    <>
      <PageHead title="الفواتير" sub="كل طلبية بسعر بيع هي فاتورة ضريبية قابلة للطباعة. الضريبة محسوبة حسب منطقة الزبون (ضفة/داخل)." />
      <form className="card fl" method="get">
        <input className="inp" style={{ flex: 1 }} name="q" defaultValue={sp.q} placeholder="رقم الطلبية أو الزبون" />
        <select className="sel" name="st" defaultValue={sp.st ?? ""}><Opts empty="الكل" list={[["open", "غير مسدّدة"], ["paid", "مسدّدة"], ["sold", "مباعة فقط"]]} /></select>
        <input className="inp" type="date" name="from" defaultValue={sp.from} /><input className="inp" type="date" name="to" defaultValue={sp.to} />
        <button className="btn">تصفية</button>
      </form>
      <div className="card">
        {rows.length === 0 ? <Empty>لا فواتير</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الفاتورة</th><th>الزبون</th><th>التاريخ</th><th>المرحلة</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td className="num"><b>{r.code}</b></td><td>{r.cust_name}</td><td className="num">{dshow(r.sale_date ?? r.order_date)}</td><td><StageTag stage={r.stage} /></td>
                <td><Money v={r.sale_price} /></td><td><Money v={r.paid} /></td><td>{r.remaining < 1 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={r.remaining} className="late" />}</td>
                <td style={{ whiteSpace: "nowrap" }}><Link href={`/orders/${r.id}/print?doc=invoice`} className="btn sm">🖨 طباعة</Link> <Link href={`/orders/${r.id}`} className="btn sm">فتح</Link></td></tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع</td><td><Money v={rows.reduce((a, r) => a + Number(r.sale_price), 0)} /></td><td><Money v={rows.reduce((a, r) => a + Number(r.paid), 0)} /></td><td><Money v={rows.reduce((a, r) => a + Number(r.remaining), 0)} /></td><td></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
