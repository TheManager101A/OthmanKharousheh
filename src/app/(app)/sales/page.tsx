import Link from "next/link";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { monthName, salesList, sumSales } from "@/lib/sales";

export default async function Sales({ searchParams }: { searchParams: Promise<{ m?: string; customer?: string; q?: string }> }) {
  await requireModule("pos");
  const sp = await searchParams;
  const all = await salesList();
  const m = sp.m === "all" ? "all" : /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : today().slice(0, 7);
  const q = (sp.q ?? "").trim();
  const rows = all.filter((r) => (m === "all" || r.day.startsWith(m)) && (!sp.customer || r.customer_id === sp.customer)
    && (!q || `${r.code ?? ""} ${r.statement ?? ""} ${r.cust_name ?? ""}`.includes(q)));
  const months = [...new Set(all.map((r) => r.day.slice(0, 7)))];
  if (m !== "all" && !months.includes(m)) months.unshift(m);
  months.sort().reverse();
  const t = sumSales(rows);
  const custName = sp.customer ? all.find((r) => r.customer_id === sp.customer)?.cust_name : null;
  return (
    <>
      <PageHead title="سجل المبيعات" sub="كل طلبية طلعت ووصلت الزبون بتنحسب بيع بتاريخ تسليمها." />
      <div className="card">
        <form method="get" className="fl" style={{ marginBottom: 12 }}>
          {sp.customer ? <input type="hidden" name="customer" value={sp.customer} /> : null}
          <select className="sel" name="m" defaultValue={m}>
            <option value="all">كل الفترات</option>
            {months.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}
          </select>
          <input className="inp" style={{ flex: 1 }} name="q" defaultValue={q} placeholder="بحث برقم الطلبية أو البيان أو اسم الزبون…" />
          <button className="btn sm">عرض</button>
          {custName ? <Link href={`/sales?m=${m}`} className="pill on">الزبون: {custName} ✕</Link> : null}
        </form>
        {rows.length === 0 ? <Empty>ما في مبيعات بهالفترة</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>تاريخ التسليم</th><th>سعر البيع</th><th>النقل</th><th>المدفوع</th><th>المتبقي</th><th>التكلفة</th><th>الربح</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code ?? "—"}</Link></td>
                <td>{r.statement}</td>
                <td>{r.customer_id ? <Link href={`/customers/${r.customer_id}`}>{r.cust_name}</Link> : r.cust_name ?? "—"}</td>
                <td className="num">{dshow(r.day)}</td>
                <td><Money v={r.price} /></td><td><Money v={r.transport} /></td><td><Money v={r.paid} /></td>
                <td>{r.remaining < 1 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={r.remaining} className="late" />}</td>
                <td><Money v={r.cost} /></td><td><Money v={r.profit} /></td>
                <td><Link href={`/orders/${r.id}/print?doc=invoice`} className="btn sm">🖨 فاتورة</Link></td>
              </tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}>
              <td colSpan={4}>المجموع ({t.count} طلبية)</td>
              <td><Money v={t.price} /></td><td><Money v={t.transport} /></td><td><Money v={t.paid} /></td><td><Money v={t.remaining} /></td><td><Money v={t.cost} /></td><td><Money v={t.profit} /></td><td></td>
            </tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
