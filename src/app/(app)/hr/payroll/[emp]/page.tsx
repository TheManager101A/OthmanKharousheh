import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { monthRange } from "@/lib/finance";
import { dshow, fmt } from "@/lib/format";
import { hrMonth, hrs, leaveBalance, monthDays, summarize } from "@/lib/hr";
import { monthName } from "@/lib/sales";

/** قسيمة راتب الموظف للشهر — للطباعة. */
export default async function Payslip({ params, searchParams }: { params: Promise<{ emp: string }>; searchParams: Promise<{ m?: string }> }) {
  await requireModule("hr");
  const { emp } = await params;
  const { month } = monthRange((await searchParams).m);
  const [d, co] = await Promise.all([hrMonth(month, emp), company()]);
  const e = d.employees[0];
  if (!e) notFound();
  const s = summarize(e, monthDays(e, month, d.punches, d.att));
  const bal = leaveBalance(e, d.leaves, `${month}-28`);
  const ap = d.payroll.get(e.id);
  const R = ({ l, v, b }: { l: string; v: string; b?: boolean }) => <tr><td style={{ fontWeight: b ? 700 : 400 }}>{l}</td><td className="num" style={{ textAlign: "end", fontWeight: b ? 700 : 400 }}>{v}</td></tr>;
  return (
    <>
      <div className="fl noprint" style={{ marginBottom: 12 }}>
        <Link href={`/hr/payroll?m=${month}`} className="btn">→ مسير الرواتب</Link>
        <Link href={`/hr/attendance/${e.id}?m=${month}`} className="btn">الدوام بالتفصيل</Link>
        <PrintButton label="🖨 طباعة القسيمة" />
      </div>
      <div className="sheet" style={{ maxWidth: 760 }}>
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 10 }}>
          <div><b style={{ fontSize: 17 }}>{co.name}</b><div className="sub">قسيمة راتب</div></div>
          <div style={{ textAlign: "end" }}><b>{monthName(month)}</b><div>{ap ? <Tag tone="ok">معتمدة — {ap.approved_by}</Tag> : <Tag tone="wn">مسودة — مش معتمدة</Tag>}</div></div>
        </div>
        <table style={{ marginTop: 12 }}><tbody>
          <R l="الموظف" v={e.name} b /><R l="رقم الهوية" v={e.national_id ?? "—"} /><R l="الوظيفة / القسم" v={`${e.job ?? "—"} / ${e.dept ?? "—"}`} /><R l="تاريخ المباشرة" v={dshow(e.hire_date)} />
        </tbody></table>
        <h3 style={{ margin: "14px 0 6px" }}>الدوام</h3>
        <table><tbody>
          <R l="أيام الدوام" v={String(s.presentDays)} /><R l="ساعات الدوام" v={hrs(s.worked)} /><R l="ساعات إضافية" v={hrs(s.ot)} /><R l="تأخير" v={`${s.late} دقيقة`} /><R l="غياب" v={`${s.absent} يوم`} />
          <R l="إجازات الشهر" v={`سنوية/طارئة ${s.annual} · مرضية ${s.sick} · بدون راتب ${s.unpaid}`} />
          <R l={`رصيد الإجازات ${month.slice(0, 4)}`} v={`سنوية ضايل ${bal.leftAnnual} · مرضية ضايل ${bal.leftSick}`} />
        </tbody></table>
        <h3 style={{ margin: "14px 0 6px" }}>الراتب</h3>
        <table><tbody>
          <R l="الراتب الأساسي" v={`${fmt(s.base)} ₪`} /><R l="البدلات" v={`${fmt(s.allow)} ₪`} /><R l="بدل الإضافي" v={`+ ${fmt(s.otPay)} ₪`} />
          <R l="خصم التأخير" v={`− ${fmt(s.latePay)} ₪`} /><R l="خصم الغياب" v={`− ${fmt(s.absPay)} ₪`} /><R l="إجازة بدون راتب" v={`− ${fmt(s.unpaidPay)} ₪`} />
          <R l="صافي الراتب" v={`${fmt(ap ? ap.net : s.net)} ₪`} b />
        </tbody></table>
        <div className="rowb" style={{ marginTop: 40 }}><span>توقيع الموظف: ____________</span><span>توقيع المحاسب: ____________</span></div>
      </div>
    </>
  );
}
