import Link from "next/link";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { type AdvRow, type Employee, type GratRow, gratuityOf, tenure } from "@/lib/hr";
import { db } from "@/lib/supabase/server";

/** جرد الأتعاب السنوي: مستحقات كل موظف ورصيده، وشو بيستحق خلال السنة المختارة. */
export default async function Gratuity({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  await requireModule("hr");
  const t = today();
  const y = /^\d{4}$/.test((await searchParams).y ?? "") ? (await searchParams).y! : t.slice(0, 4);
  const sb = await db();
  const [{ data: e }, { data: g }, { data: a }] = await Promise.all([
    sb.from("kh_employees").select("*").order("name"),
    sb.from("kh_emp_gratuity").select("*"),
    sb.from("kh_emp_advances").select("*"),
  ]);
  const emps = ((e ?? []) as Employee[]).filter((x) => x.active || (g ?? []).some((r) => r.employee_id === x.id));
  const rows = emps.map((x) => {
    const gr = ((g ?? []) as GratRow[]).filter((r) => r.employee_id === x.id), ad = ((a ?? []) as AdvRow[]).filter((r) => r.employee_id === x.id);
    const s = gratuityOf(x, gr, ad);
    const inYear = s.years.filter((yy) => yy.due.startsWith(y));
    return { x, s, yearDue: inYear.reduce((m, yy) => m + yy.amount, 0), yearDates: inYear.map((yy) => yy.due), missing: s.years.some((yy) => yy.reached && !yy.set) };
  });
  const years = [...new Set([t.slice(0, 4), String(Number(t.slice(0, 4)) + 1), String(Number(t.slice(0, 4)) - 1)])].sort().reverse();
  return (
    <>
      <PageHead title="الأتعاب ونهاية الخدمة" sub="لكل موظف: الأتعاب اللي استحقها من تاريخ تعيينه، شو أخذ منها وشو أخذ سلف، ورصيده (مستحقات نهاية الخدمة)، وشو بيستحق خلال السنة المختارة للجرد السنوي.">
        <form method="get" className="fl"><select className="sel" name="y" defaultValue={y}>{years.map((v) => <option key={v} value={v}>سنة {v}</option>)}</select><button className="btn sm">عرض</button></form>
      </PageHead>
      <div className="card">
        {rows.length === 0 ? <Empty>ما في موظفين</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>تاريخ التعيين</th><th>المدة</th><th>بيستحق بـ {y}</th><th>المستحق لليوم</th><th>أخذ من أتعابه</th><th>سلف</th><th>الرصيد</th><th>الأتعاب الجاية</th></tr></thead>
            <tbody>{rows.map(({ x, s, yearDue, yearDates, missing }) => (
              <tr key={x.id}>
                <td><Link href={`/hr/employees/${x.id}`} style={{ fontWeight: 700 }}>{x.name}</Link>{missing ? <div><Tag tone="wn">في سنة بدون قيمة</Tag></div> : null}</td>
                <td className="num">{dshow(x.hire_date)}</td><td>{tenure(x.hire_date)}</td>
                <td><Money v={yearDue} />{yearDates.length ? <div className="sub num">{yearDates.map(dshow).join("، ")}</div> : null}</td>
                <td><Money v={s.earned} /></td><td><Money v={s.drawn} /></td><td><Money v={s.advances} /></td>
                <td><b><Money v={s.balance} className={s.balance < 0 ? "late" : ""} /></b></td>
                <td>{s.next ? <span className="num">{dshow(s.next.due)}{s.next.amount ? <> · <Money v={s.next.amount} /></> : null}</span> : "—"}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={3}>المجموع</td><td><Money v={rows.reduce((m, r) => m + r.yearDue, 0)} /></td><td><Money v={rows.reduce((m, r) => m + r.s.earned, 0)} /></td><td><Money v={rows.reduce((m, r) => m + r.s.drawn, 0)} /></td><td><Money v={rows.reduce((m, r) => m + r.s.advances, 0)} /></td><td><Money v={rows.reduce((m, r) => m + r.s.balance, 0)} /></td><td></td></tr></tfoot>
          </table></div>
        )}
        <div className="sub" style={{ textAlign: "start" }}>قيمة أتعاب كل سنة بتنكتب من ملف الموظف ← «الأتعاب السنوية والسلف»، وهناك كمان بتنسجّل السلف والدفعات من الأتعاب.</div>
      </div>
    </>
  );
}
