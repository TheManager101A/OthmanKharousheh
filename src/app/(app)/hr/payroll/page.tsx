import { PrintButton } from "@/components/forms";
import { Empty, Kpi, Money, PageHead, Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { monthRange } from "@/lib/finance";
import { computePay } from "@/lib/payroll";
import { db } from "@/lib/supabase/server";
import { approvePayroll, unapprovePayroll } from "../actions";

export default async function Payroll({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requireModule("hr");
  const { m } = await searchParams;
  const r = monthRange(m);
  const sb = await db();
  const [{ data: emps }, { data: att }, { data: appr }] = await Promise.all([
    sb.from("kh_employees").select("*").eq("active", true).order("name"),
    sb.from("kh_attendance").select("employee_id, day, status, value").gte("day", r.from).lte("day", r.to),
    sb.from("kh_payroll").select("*").eq("month", r.month),
  ]);
  const am = new Map((appr ?? []).map((a) => [a.employee_id, a]));
  const rows = (emps ?? []).map((e) => ({ e, p: computePay(e, att ?? []), a: am.get(e.id) }));
  const ap = canAppr(me, "hr");
  const pending = rows.filter((x) => !x.a);
  return (
    <>
      <PageHead title={`مسير الرواتب — ${r.month}`} sub="الراتب بينحسب تلقائياً من الدوام: الإضافي ×1.5 من أجر الساعة (الأساسي ÷ 208)، التأخير بالدقيقة، الغياب = الأساسي ÷ 26 لكل يوم. الاعتماد بيثبّت الرقم وبيظهر بالمالية.">
        <form method="get" className="fl noprint"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} /><button className="btn sm">عرض</button></form>
        <span className="noprint"><PrintButton label="🖨 طباعة المسير" /></span>
      </PageHead>
      <div className="kpis noprint">
        <Kpi label="صافي الرواتب المحسوب" value={<Money v={rows.reduce((a, x) => a + (x.a ? Number(x.a.net) : x.p.net), 0)} />} />
        <Kpi label="معتمدة" value={`${rows.length - pending.length}/${rows.length}`} />
        <Kpi label="ساعات إضافي" value={rows.reduce((a, x) => a + x.p.ot, 0)} />
        <Kpi label="أيام غياب" value={rows.reduce((a, x) => a + x.p.ab, 0)} />
      </div>
      <div className="card">
        {rows.length === 0 ? <Empty>لا موظفين</Empty> : (
          <form action={approvePayroll}>
            <input type="hidden" name="month" value={r.month} />
            <div className="tw"><table>
              <thead><tr><th>الموظف</th><th>الأساسي</th><th>البدلات</th><th>إضافي</th><th>خصم تأخير</th><th>خصم غياب</th><th>الصافي</th><th>الحالة</th></tr></thead>
              <tbody>{rows.map(({ e, p, a }) => (
                <tr key={e.id}>
                  <td>{ap && !a ? <input type="checkbox" name="emp" value={e.id} defaultChecked className="noprint" style={{ marginInlineEnd: 6 }} /> : null}<a href={`/hr/payroll/${e.id}?m=${r.month}`} style={{ fontWeight: 700, color: "var(--br)" }}>{e.name}</a><div className="sub">{e.job ?? ""} · تقويم وكشف ←</div></td>
                  <td><Money v={p.base} /></td><td><Money v={p.allow} /></td>
                  <td><Money v={p.otPay} /> <span className="sub">({p.ot} س)</span></td>
                  <td style={{ color: "var(--er)" }}><Money v={p.latePay} /> <span className="sub">({p.late} د)</span></td>
                  <td style={{ color: "var(--er)" }}><Money v={p.abPay} /> <span className="sub">({p.ab} يوم)</span></td>
                  <td><b><Money v={a ? a.net : p.net} /></b></td>
                  <td>{a ? <span className="acts"><Tag tone="ok">معتمد — {a.approved_by}</Tag>{ap ? <button formAction={unapprovePayroll} name="unemp" value={e.id} className="btn sm noprint">إلغاء</button> : null}</span> : <Tag tone="wn">للمراجعة</Tag>}</td>
                </tr>
              ))}</tbody>
            </table></div>
            {ap && pending.length ? <button className="btn pri noprint" style={{ marginTop: 12 }}>✓ اعتماد رواتب المحدَّدين</button> : null}
          </form>
        )}
      </div>
    </>
  );
}
