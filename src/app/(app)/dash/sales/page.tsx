import Link from "next/link";
import { Empty, Kpi, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dashOrders } from "@/lib/dash";
import { dshow, fmt, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function MonthSales() {
  await requireModule("dash");
  const d = await dashOrders();
  const t = today();
  const sb = await db();
  const { data: year } = await sb.from("kh_orders").select("sale_price, sale_date").eq("sold", "yes").eq("cancelled", false).gte("sale_date", `${t.slice(0, 4)}-01-01`);
  const months = Array.from({ length: 12 }, (_, i) => (year ?? []).filter((x) => Number(x.sale_date!.slice(5, 7)) === i + 1).reduce((a, x) => a + Number(x.sale_price), 0));
  const mx = Math.max(...months, 1), cur = Number(t.slice(5, 7));
  const l = [...d.soldMonth].sort((a, b) => (a.sale_date! < b.sale_date! ? 1 : -1));
  const total = l.reduce((a, o) => a + Number(o.sale_price), 0);
  return (
    <>
      <PageHead title={`مبيعات الشهر — ${t.slice(0, 7)}`} sub="الطلبيات المعلّمة «بيع الطلبية = نعم» بتاريخ بيع هذا الشهر." />
      <div className="kpis">
        <Kpi label="عدد الطلبيات المباعة" value={l.length} />
        <Kpi label="مجموع المبيعات" value={<Money v={total} />} />
        <Kpi label="المحصّل منها" value={<Money v={l.reduce((a, o) => a + Number(o.paid), 0)} />} />
        <Kpi label="الربح المتوقع" value={<Money v={l.reduce((a, o) => a + Number(o.expected_profit), 0)} />} />
      </div>
      <div className="card">
        {l.length === 0 ? <Empty>لا مبيعات هذا الشهر بعد</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>الوسيط</th><th>البيان</th><th>تاريخ البيع</th><th>سعر البيع</th><th>المدفوع</th><th>المتبقي</th></tr></thead>
            <tbody>{l.map((o) => (
              <tr key={o.id}><td><Link href={`/orders/${o.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{o.code}</Link></td><td>{o.cust_name}</td><td>{o.statement}</td><td className="num">{dshow(o.sale_date)}</td>
                <td><Money v={o.sale_price} /></td><td><Money v={o.paid} /></td><td><Money v={o.remaining} className={Number(o.remaining) > 0 ? "late" : ""} /></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <div className="card">
        <h2>المبيعات الشهرية {t.slice(0, 4)} (₪)</h2>
        <div className="bars">{months.map((v, i) => <div key={i} title={`${i + 1}: ${fmt(v)} ₪`} style={{ height: `${Math.max(2, (v / mx) * 100)}%`, background: i + 1 === cur ? "var(--wal)" : undefined }} />)}</div>
        <div className="rowb sub">{months.map((_, i) => <span key={i}>{i + 1}</span>)}</div>
      </div>
    </>
  );
}
