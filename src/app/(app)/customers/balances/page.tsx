import Link from "next/link";
import { Empty, Kpi, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { customerBalances } from "@/lib/balances";

export default async function Balances() {
  await requireModule("customers");
  const list = (await customerBalances()).filter((c) => Math.abs(c.balance) >= 1).sort((a, b) => b.balance - a.balance);
  const owed = list.filter((c) => c.balance > 0);
  return (
    <>
      <PageHead title="أرصدة الزبائن" sub="الرصيد = مجموع أسعار الطلبيات غير الملغاة − الدفعات (بدون الشيكات المرتجعة). الرصيد السالب يعني دفعة زائدة على الحساب." />
      <div className="kpis">
        <Kpi label="زبائن عليهم ذمم" value={owed.length} />
        <Kpi label="مجموع الذمم" value={<Money v={owed.reduce((a, c) => a + c.balance, 0)} />} />
      </div>
      <div className="card">
        {list.length === 0 ? <Empty>كل الحسابات مسدّدة ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الزبون</th><th>الهاتف</th><th>مجموع الطلبيات</th><th>المدفوع</th><th>الرصيد</th><th></th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}><td><b>{c.name}</b></td><td className="num">{c.phone ?? "—"}</td><td><Money v={c.billed} /></td><td><Money v={c.paid} /></td>
                <td><b><Money v={c.balance} className={c.balance > 0 ? "late" : ""} /></b></td>
                <td><Link className="btn sm" href={`/customers/${c.id}`}>كشف الحساب</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
