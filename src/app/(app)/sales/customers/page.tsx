import Link from "next/link";
import { Empty, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { today } from "@/lib/format";
import { monthName, salesList, sumSales, type Sale } from "@/lib/sales";

export default async function CustomerInventory({ searchParams }: { searchParams: Promise<{ p?: string; q?: string }> }) {
  await requireModule("pos");
  const sp = await searchParams;
  const all = await salesList();
  const p = sp.p === "all" || /^\d{4}(-\d{2})?$/.test(sp.p ?? "") ? sp.p! : "all";
  const q = (sp.q ?? "").trim();
  const inPeriod = all.filter((r) => p === "all" || r.day.startsWith(p));
  const groups = new Map<string, Sale[]>();
  for (const r of inPeriod) {
    const k = r.customer_id ?? `name:${r.cust_name ?? "—"}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const rows = [...groups.entries()].map(([k, list]) => ({ k, id: list[0].customer_id, name: list[0].cust_name ?? "—", last: list[0].day, t: sumSales(list) }))
    .filter((r) => !q || r.name.includes(q))
    .sort((a, b) => b.t.price - a.t.price);
  const t = sumSales(inPeriod.filter((r) => !q || (r.cust_name ?? "").includes(q)));
  const months = [...new Set(all.map((r) => r.day.slice(0, 7)))].sort().reverse();
  const years = [...new Set([today().slice(0, 4), ...all.map((r) => r.day.slice(0, 4))])].sort().reverse();
  const period = p === "all" ? "all" : p;
  return (
    <>
      <PageHead title="جرد الزبائن" sub="لكل زبون: كم طلبية استلم، قيمتها، شو دفع وشو ضايل عليه بالفترة اللي بتختارها." />
      <div className="card">
        <form method="get" className="fl" style={{ marginBottom: 12 }}>
          <select className="sel" name="p" defaultValue={period}>
            <option value="all">كل الفترات</option>
            {years.map((y) => <option key={y} value={y}>سنة {y}</option>)}
            {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
          <input className="inp" style={{ flex: 1 }} name="q" defaultValue={q} placeholder="بحث باسم الزبون…" />
          <button className="btn sm">عرض</button>
        </form>
        {rows.length === 0 ? <Empty>ما في مبيعات بهالفترة</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الزبون</th><th>عدد الطلبيات</th><th>آخر تسليم</th><th>المبيعات</th><th>النقل</th><th>المدفوع</th><th>المتبقي عليه</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.k}>
                <td>{r.id ? <Link href={`/customers/${r.id}`} style={{ fontWeight: 700 }}>{r.name}</Link> : <b>{r.name}</b>}</td>
                <td className="num">{r.t.count}</td><td className="num">{r.last.split("-").reverse().join("/")}</td>
                <td><Money v={r.t.price} /></td><td><Money v={r.t.transport} /></td><td><Money v={r.t.paid} /></td>
                <td>{r.t.remaining >= 1 ? <Money v={r.t.remaining} className="late" /> : <Money v={0} />}</td>
                <td className="fl" style={{ flexWrap: "nowrap" }}>
                  {r.id ? <Link href={`/sales?customer=${r.id}&m=${p.length === 7 ? p : "all"}`} className="btn sm">طلبياته</Link> : null}
                  {r.id ? <Link href={`/customers/${r.id}/statement`} className="btn sm">كشف حساب</Link> : null}
                </td>
              </tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}>
              <td>المجموع ({rows.length} زبون)</td><td className="num">{t.count}</td><td></td><td><Money v={t.price} /></td><td><Money v={t.transport} /></td><td><Money v={t.paid} /></td><td><Money v={t.remaining} /></td><td></td>
            </tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
