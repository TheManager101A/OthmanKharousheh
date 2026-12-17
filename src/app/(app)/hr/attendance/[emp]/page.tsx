import Link from "next/link";
import { notFound } from "next/navigation";
import { Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { monthRange } from "@/lib/finance";
import { dshow } from "@/lib/format";
import { hhmm, hrMonth, hrs, leaveBalance, monthDays, summarize, WEEKDAYS } from "@/lib/hr";
import { monthName } from "@/lib/sales";

export default async function EmployeeMonth({ params, searchParams }: { params: Promise<{ emp: string }>; searchParams: Promise<{ m?: string }> }) {
  await requireModule("hr");
  const { emp } = await params;
  const { month } = monthRange((await searchParams).m);
  const d = await hrMonth(month, emp);
  const e = d.employees[0];
  if (!e) notFound();
  const days = monthDays(e, month, d.punches, d.att);
  const s = summarize(e, days);
  const bal = leaveBalance(e, d.leaves, `${month}-28`);
  const approved = d.payroll.get(e.id);
  return (
    <>
      <PageHead title={`دوام ${e.name}`} sub={`${monthName(month)} — ${e.job ?? ""}`}>
        <form method="get" className="fl">
          <input className="inp" type="month" name="m" defaultValue={month} style={{ height: 34 }} /><button className="btn sm">عرض</button>
          <Link href={`/hr/employees/${e.id}`} className="btn sm">ملف الموظف</Link>
          <Link href={`/hr/payroll/${e.id}?m=${month}`} className="btn sm pri">🧾 قسيمة الراتب</Link>
        </form>
      </PageHead>
      <div className="grid g2">
        <div className="card">
          <h2>ملخص الشهر</h2>
          <table><tbody>
            <tr><td>أيام الدوام</td><td><b>{s.presentDays}</b> يوم</td></tr>
            <tr><td>مجموع ساعات الدوام</td><td><b>{hrs(s.worked)}</b></td></tr>
            <tr><td>ساعات إضافية</td><td>{hrs(s.ot)}</td></tr>
            <tr><td>تأخير</td><td className={s.late ? "late" : ""}>{s.late} دقيقة</td></tr>
            <tr><td>أيام غياب</td><td className={s.absent ? "late" : ""}>{s.absent}</td></tr>
            <tr><td>أيام إجازة هالشهر</td><td>{s.leaves} (سنوية/طارئة {s.annual} · مرضية {s.sick} · بدون راتب {s.unpaid})</td></tr>
            <tr><td>رصيد الإجازة السنوية {month.slice(0, 4)}</td><td>ضايل <b>{bal.leftAnnual}</b> من {bal.annual}</td></tr>
            <tr><td>رصيد الإجازة المرضية {month.slice(0, 4)}</td><td>ضايل <b>{bal.leftSick}</b> من {bal.sick}</td></tr>
          </tbody></table>
        </div>
        <div className="card">
          <h2>الراتب المتوقع {approved ? <Tag tone="ok">معتمد</Tag> : <Tag tone="wn">مش معتمد لسا</Tag>}</h2>
          <table><tbody>
            <tr><td>الراتب الأساسي</td><td><Money v={s.base} /></td></tr>
            <tr><td>البدلات</td><td><Money v={s.allow} /></td></tr>
            <tr><td>+ إضافي ({hrs(s.ot)} × 1.5)</td><td><Money v={s.otPay} /></td></tr>
            <tr><td>− خصم التأخير</td><td><Money v={s.latePay} /></td></tr>
            <tr><td>− خصم الغياب ({s.absent} يوم)</td><td><Money v={s.absPay} /></td></tr>
            <tr><td>− إجازة بدون راتب ({s.unpaid} يوم)</td><td><Money v={s.unpaidPay} /></td></tr>
            <tr style={{ fontWeight: 700, fontSize: 16 }}><td>صافي الراتب</td><td><Money v={s.net} /></td></tr>
          </tbody></table>
          <div className="sub" style={{ textAlign: "start" }}>سعر الساعة {Math.round(s.hourRate * 100) / 100} ₪ · سعر اليوم {Math.round(s.dayRate * 100) / 100} ₪. الشهر الجاري بيكمل يتحدّث لآخر يوم.</div>
        </div>
      </div>
      <div className="card">
        <h2>الدوام بالتفصيل</h2>
        <div className="tw"><table>
          <thead><tr><th>اليوم</th><th>التاريخ</th><th>الحالة</th><th>دخول</th><th>خروج</th><th>الساعات</th><th>تأخير</th><th>إضافي</th></tr></thead>
          <tbody>{days.filter((x) => !x.future).map((x) => (
            <tr key={x.day} className={x.leave ? "lv" : x.absent ? "abs" : x.off ? "off" : ""}>
              <td>{WEEKDAYS[x.wd]}</td><td className="num">{dshow(x.day)}</td>
              <td>{x.leave ? <Tag tone="pu">إجازة {x.leave}</Tag> : x.present ? <Tag tone="ok">داوم{x.manual ? " (يدوي)" : ""}</Tag> : x.off ? <Tag tone="mu">عطلة</Tag> : x.before ? <Tag tone="mu">قبل التعيين</Tag> : x.absent ? <Tag tone="er">غياب</Tag> : <Tag tone="wn">لسا</Tag>}</td>
              <td className="num">{hhmm(x.inMin)}</td><td className="num">{hhmm(x.outMin)}{x.present && x.outMin == null ? " ⚠" : ""}</td>
              <td>{x.worked ? hrs(x.worked) : "—"}</td><td className={x.late ? "late" : ""}>{x.late ? `${x.late} د` : "—"}</td><td>{x.ot ? hrs(x.ot) : "—"}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={5}>المجموع</td><td>{hrs(s.worked)}</td><td>{s.late} د</td><td>{hrs(s.ot)}</td></tr></tfoot>
        </table></div>
        <div className="sub" style={{ textAlign: "start" }}>⚠ = بصمة دخول بدون خروج. صحّحها من «تسجيل دوام يدوي».</div>
      </div>
    </>
  );
}
