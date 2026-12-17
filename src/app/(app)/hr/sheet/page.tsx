import Link from "next/link";
import { ConfirmButton, PrintButton } from "@/components/forms";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { canAppr, canView, requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { monthRange } from "@/lib/finance";
import { fmt, today } from "@/lib/format";
import { hrs } from "@/lib/hr";
import { monthSheet } from "@/lib/hr-sheet";
import { monthName } from "@/lib/sales";
import { db } from "@/lib/supabase/server";
import { postPayrollToExpenses } from "../actions";

export default async function AttendanceSheet({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requireModule("hr");
  const { month } = monthRange((await searchParams).m);
  const sb = await db();
  const [{ rows, total }, co, posted] = await Promise.all([
    monthSheet(month), company(),
    canView(me, "fin") ? sb.from("kh_expenses").select("id, amount, spent_on").eq("payroll_month", month).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const cur = month === today().slice(0, 7);
  return (
    <>
      <PageHead title="جرد الدوام والرواتب" sub="ملف الشهر لكل الموظفين: دوامهم وساعاتهم وإجازاتهم وكم راتب كل واحد، والمجموع. بعد الاعتماد بتترحّل الرواتب للمصروفات الشهرية بالمالية.">
        <form method="get" className="fl noprint">
          <input className="inp" type="month" name="m" defaultValue={month} style={{ height: 34 }} /><button className="btn sm">عرض</button>
          <a href={`/hr/sheet/csv?m=${month}`} className="btn sm">⇩ تنزيل الملف (Excel)</a>
          <PrintButton />
        </form>
      </PageHead>
      <div className="card noprint">
        <div className="fl">
          <b>مجموع رواتب {monthName(month)}: <Money v={total} /></b>
          {posted.data ? <Tag tone="ok">مترحّلة للمصروفات ({fmt(posted.data.amount)} ₪)</Tag> : <Tag tone="wn">لسا ما انترحّلت للمصروفات</Tag>}
          {canAppr(me, "hr") && rows.length ? (
            <form action={postPayrollToExpenses} style={{ marginInlineStart: "auto" }}>
              <input type="hidden" name="month" value={month} />
              <ConfirmButton className="btn pri" message={`اعتماد رواتب ${monthName(month)} لكل الموظفين (${fmt(total)} ₪) وترحيلها للمصروفات؟${cur ? "\nانتبه: الشهر لسا ما خلص." : ""}`}>{posted.data ? "↻ إعادة الاعتماد وتحديث المصروفات" : "✓ اعتماد الرواتب وترحيلها للمصروفات"}</ConfirmButton>
            </form>
          ) : null}
        </div>
        {cur ? <div className="sub" style={{ textAlign: "start" }}>الشهر لسا ما خلص — الأفضل تعتمد وترحّل بأول الشهر الجاي.</div> : null}
      </div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 10, marginBottom: 10 }}>
          <div><b style={{ fontSize: 17 }}>{co.name}</b><div className="sub">جرد الدوام والرواتب</div></div>
          <b>{monthName(month)}</b>
        </div>
        {rows.length === 0 ? <Empty>ما في موظفين</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>القسم</th><th>أيام الدوام</th><th>الساعات</th><th>إضافي</th><th>تأخير</th><th>غياب</th><th>إجازات</th><th>الأساسي + البدلات</th><th>إضافات</th><th>خصومات</th><th>الصافي</th><th className="noprint"></th></tr></thead>
            <tbody>{rows.map(({ e, s, approved }) => (
              <tr key={e.id}>
                <td><Link href={`/hr/attendance/${e.id}?m=${month}`} style={{ fontWeight: 700 }}>{e.name}</Link></td><td>{e.dept ?? "—"}</td>
                <td className="num">{s.presentDays}</td><td>{hrs(s.worked)}</td><td>{hrs(s.ot)}</td><td className="num">{s.late} د</td><td className="num">{s.absent}</td>
                <td className="num">{s.leaves}{s.sick ? ` (مرضية ${s.sick})` : ""}</td>
                <td><Money v={s.base + s.allow} /></td><td><Money v={s.otPay} /></td><td><Money v={s.deductions} /></td><td><b><Money v={s.net} /></b></td>
                <td className="noprint">{approved ? <Tag tone="ok">معتمد</Tag> : null}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}>
              <td colSpan={2}>المجموع ({rows.length} موظف)</td>
              <td className="num">{rows.reduce((a, r) => a + r.s.presentDays, 0)}</td><td>{hrs(rows.reduce((a, r) => a + r.s.worked, 0))}</td><td>{hrs(rows.reduce((a, r) => a + r.s.ot, 0))}</td>
              <td></td><td className="num">{rows.reduce((a, r) => a + r.s.absent, 0)}</td><td className="num">{rows.reduce((a, r) => a + r.s.leaves, 0)}</td>
              <td><Money v={rows.reduce((a, r) => a + r.s.base + r.s.allow, 0)} /></td><td><Money v={rows.reduce((a, r) => a + r.s.otPay, 0)} /></td><td><Money v={rows.reduce((a, r) => a + r.s.deductions, 0)} /></td><td><Money v={total} /></td><td className="noprint"></td>
            </tr></tfoot>
          </table></div>
        )}
        <div className="rowb" style={{ marginTop: 36 }}><span>إعداد: ____________</span><span>اعتماد المدير العام: ____________</span></div>
      </div>
    </>
  );
}
