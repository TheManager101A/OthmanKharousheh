import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { monthRange } from "@/lib/finance";
import { fmt } from "@/lib/format";
import { hrs } from "@/lib/hr";
import { monthSheet } from "@/lib/hr-sheet";
import { monthName } from "@/lib/sales";
import { approvePayroll, unapprovePayroll } from "../actions";

export default async function Payroll({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requireModule("hr");
  const { month } = monthRange((await searchParams).m);
  const { rows, total } = await monthSheet(month);
  const appr = canAppr(me, "hr");
  const pending = rows.filter((r) => !r.approved);
  return (
    <>
      <PageHead title={`مسير الرواتب — ${monthName(month)}`} sub="لكل موظف: راتبه، ساعات دوامه، إجازاته هالشهر وكم ضايله من رصيده السنوي والمرضي، والخصومات والصافي. الإجازات المرضية والسنوية جاية من طلبات الإجازة الموافق عليها.">
        <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={month} style={{ height: 34 }} /><button className="btn sm">عرض</button></form>
      </PageHead>
      <div className="card">
        {rows.length === 0 ? <Empty>ما في موظفين</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>الراتب الشهري</th><th>ساعات الدوام</th><th>إضافي</th><th>غياب</th><th>إجازات الشهر</th><th>ضايل سنوية</th><th>ضايل مرضية</th><th>الخصومات</th><th>الإضافات</th><th>الصافي</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{rows.map(({ e, s, bal, approved }) => (
              <tr key={e.id}>
                <td><Link href={`/hr/attendance/${e.id}?m=${month}`} style={{ fontWeight: 700 }}>{e.name}</Link><div className="daycell">{e.job ?? ""}</div></td>
                <td><Money v={s.base + s.allow} /></td><td>{hrs(s.worked)}</td><td>{hrs(s.ot)}</td><td className="num">{s.absent}</td>
                <td>{s.leaves ? <span className="num">{s.leaves}</span> : "—"}{s.annual ? <div className="daycell">سنوية {s.annual}</div> : null}{s.sick ? <div className="daycell">مرضية {s.sick}</div> : null}{s.unpaid ? <div className="daycell">بدون راتب {s.unpaid}</div> : null}</td>
                <td className={`num${bal.leftAnnual < 0 ? " late" : ""}`}>{bal.leftAnnual} / {bal.annual}</td>
                <td className={`num${bal.leftSick < 0 ? " late" : ""}`}>{bal.leftSick} / {bal.sick}</td>
                <td><Money v={s.deductions} /></td><td><Money v={s.otPay} /></td><td><b><Money v={s.net} /></b>{approved && Math.abs(Number(approved.net) - s.net) > 1 ? <div className="daycell">المعتمد {fmt(approved.net)}</div> : null}</td>
                <td>{approved ? <Tag tone="ok">معتمد</Tag> : <Tag tone="wn">بانتظار الاعتماد</Tag>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <span className="acts">
                    <Link href={`/hr/payroll/${e.id}?m=${month}`} className="btn sm">🧾 القسيمة</Link>
                    {appr && !approved ? <form action={approvePayroll}><input type="hidden" name="month" value={month} /><input type="hidden" name="emp" value={e.id} /><button className="btn sm pri">اعتماد</button></form> : null}
                    {appr && approved ? <form action={unapprovePayroll}><input type="hidden" name="month" value={month} /><input type="hidden" name="unemp" value={e.id} /><ConfirmButton message="إلغاء اعتماد راتب هالموظف؟">إلغاء</ConfirmButton></form> : null}
                  </span>
                </td>
              </tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td>المجموع</td><td><Money v={rows.reduce((a, r) => a + r.s.base + r.s.allow, 0)} /></td><td>{hrs(rows.reduce((a, r) => a + r.s.worked, 0))}</td><td>{hrs(rows.reduce((a, r) => a + r.s.ot, 0))}</td><td colSpan={4}></td><td><Money v={rows.reduce((a, r) => a + r.s.deductions, 0)} /></td><td><Money v={rows.reduce((a, r) => a + r.s.otPay, 0)} /></td><td><Money v={total} /></td><td colSpan={2}></td></tr></tfoot>
          </table></div>
        )}
        {appr && pending.length ? (
          <form action={approvePayroll} className="fl">
            <input type="hidden" name="month" value={month} />
            {pending.map((r) => <input key={r.e.id} type="hidden" name="emp" value={r.e.id} />)}
            <ConfirmButton className="btn pri" message={`اعتماد رواتب ${pending.length} موظف؟`}>✓ اعتماد كل الرواتب المعلّقة ({pending.length})</ConfirmButton>
            <Link href={`/hr/sheet?m=${month}`} className="btn">جرد الدوام وترحيل الرواتب للمصروفات ←</Link>
          </form>
        ) : <Link href={`/hr/sheet?m=${month}`} className="btn" style={{ alignSelf: "start" }}>جرد الدوام وترحيل الرواتب للمصروفات ←</Link>}
      </div>
    </>
  );
}
