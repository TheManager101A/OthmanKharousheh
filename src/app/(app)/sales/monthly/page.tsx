import Link from "next/link";
import { Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { today } from "@/lib/format";
import { MONTHS_AR, salesList, sumSales } from "@/lib/sales";

export default async function Monthly({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  await requireModule("pos");
  const sp = await searchParams;
  const all = await salesList();
  const y = /^\d{4}$/.test(sp.y ?? "") ? sp.y! : today().slice(0, 4);
  const years = [...new Set([today().slice(0, 4), ...all.map((r) => r.day.slice(0, 4))])].sort().reverse();
  const yearRows = all.filter((r) => r.day.startsWith(y));
  const months = MONTHS_AR.map((name, i) => {
    const key = `${y}-${String(i + 1).padStart(2, "0")}`;
    return { key, name, t: sumSales(yearRows.filter((r) => r.day.startsWith(key))) };
  });
  const t = sumSales(yearRows);
  return (
    <>
      <PageHead title="الجرد الشهري" sub="ملخص مبيعات كل شهر: عدد الطلبيات اللي وصلت الزبون، قيمتها، شو انقبض منها وشو ضايل، والربح بعد تكلفة الخشب والقماش.">
        <form method="get" className="fl">
          <select className="sel" name="y" defaultValue={y}>{years.map((x) => <option key={x} value={x}>{x}</option>)}</select>
          <button className="btn sm">عرض</button>
        </form>
      </PageHead>
      <div className="card">
        <div className="tw"><table>
          <thead><tr><th>الشهر</th><th>عدد الطلبيات</th><th>المبيعات</th><th>النقل</th><th>المقبوض</th><th>المتبقي</th><th>التكلفة</th><th>الربح</th><th></th></tr></thead>
          <tbody>{months.map(({ key, name, t: m }) => (
            <tr key={key} style={m.count ? undefined : { color: "var(--mu)" }}>
              <td><b>{name}</b></td><td className="num">{m.count}</td>
              <td><Money v={m.price} /></td><td><Money v={m.transport} /></td><td><Money v={m.paid} /></td>
              <td>{m.remaining >= 1 ? <Money v={m.remaining} className="late" /> : <Money v={0} />}</td>
              <td><Money v={m.cost} /></td><td><Money v={m.profit} /></td>
              <td>{m.count ? <Link href={`/sales?m=${key}`} className="btn sm">التفاصيل</Link> : null}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr style={{ fontWeight: 700 }}>
            <td>مجموع {y}</td><td className="num">{t.count}</td><td><Money v={t.price} /></td><td><Money v={t.transport} /></td><td><Money v={t.paid} /></td><td><Money v={t.remaining} /></td><td><Money v={t.cost} /></td><td><Money v={t.profit} /></td><td></td>
          </tr></tfoot>
        </table></div>
      </div>
    </>
  );
}
