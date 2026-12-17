import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { hhmm, hrMonth, hrs, monthDays, WEEKDAYS } from "@/lib/hr";
import { importPunches, relinkPunches, saveAttendance } from "../actions";

export default async function Attendance({ searchParams }: { searchParams: Promise<{ v?: string; d?: string; emp?: string }> }) {
  const me = await requireModule("hr");
  const sp = await searchParams;
  const ed = canEdit(me, "hr");
  const v = ed && (sp.v === "import" || sp.v === "manual") ? sp.v : "day";
  const t = today();
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") ? sp.d! : t;
  const nav = (
    <SubNav items={[
      { href: `/hr/attendance?d=${day}`, label: "دوام اليوم", on: v === "day" },
      ...(ed ? [
        { href: "/hr/attendance?v=import", label: "⇪ استيراد من جهاز البصمة", on: v === "import" },
        { href: `/hr/attendance?v=manual&d=${day}`, label: "＋ تسجيل دوام يدوي", on: v === "manual", add: true },
      ] : []),
    ]} />
  );
  const data = await hrMonth(day.slice(0, 7));
  const emps = data.employees.filter((e) => e.active);

  if (v === "import") {
    const unlinked = emps.filter((e) => !e.fingerprint_id);
    return (
      <>
        <PageHead title="استيراد الدوام من جهاز البصمة" sub="من جهاز البصمة (أو برنامجه على الكمبيوتر) صدّر «سجل الحضور» كملف (attlog.dat أو txt أو csv) وارفعه هون. كل سطر فيه رقم الموظف على الجهاز والتاريخ والساعة. البصمات المكررة ما بتنحسب مرتين." />
        {nav}
        <div className="grid g21">
          <div className="card">
            <ActionForm action={importPunches} resetOnOk>
              <label className="fld">ملف سجل الحضور<input className="inp" type="file" name="file" accept=".dat,.txt,.csv,.log" required /></label>
              <Submit>⇪ استيراد البصمات</Submit>
            </ActionForm>
            <div className="sub" style={{ textAlign: "start" }}>بيقبل صيغ زي: <span className="num" dir="ltr">17  2026-12-17 07:58:12  1  0</span> أو <span className="num" dir="ltr">17,17/12/2026,07:58</span></div>
          </div>
          <div className="card">
            <h2>ربط الموظفين بالجهاز</h2>
            {unlinked.length ? <><div className="sub" style={{ textAlign: "start" }}>هدول الموظفين ما إلهم رقم بصمة، دوامهم ما رح ينحسب من الجهاز:</div>
              <ul style={{ margin: 0, paddingInlineStart: 18 }}>{unlinked.map((e) => <li key={e.id}><Link href={`/hr/employees/${e.id}`}>{e.name}</Link></li>)}</ul></> : <div className="msg-ok">كل الموظفين مربوطين بالجهاز ✓</div>}
            <form action={relinkPunches}><button className="btn sm">إعادة ربط البصمات القديمة بالموظفين</button></form>
          </div>
        </div>
      </>
    );
  }

  if (v === "manual") {
    return (
      <>
        <PageHead title="تسجيل دوام يدوي" sub="للأيام اللي الجهاز ما سجّل فيها (نسي يبصم، عطل بالجهاز، شغل برّا المنجرة). التسجيل اليدوي بيغلب على البصمة بهداك اليوم." />
        {nav}
        <div className="card" style={{ maxWidth: 760 }}>
          <ActionForm action={saveAttendance}>
            <div className="frm">
              <label className="fld">الموظف<select className="sel" name="employee_id" required defaultValue={sp.emp ?? ""}><option value="">—</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
              <label className="fld">اليوم<input className="inp" type="date" name="day" defaultValue={day} max={t} required /></label>
              <label className="fld">الحالة<select className="sel" name="status"><option value="p">داوم (بساعات)</option><option value="a">غياب</option><option value="clear">إلغاء التسجيل اليدوي (رجوع للبصمة)</option></select></label>
              <label className="fld">ساعة الدخول<input className="inp" type="time" name="in_time" /></label>
              <label className="fld">ساعة الخروج<input className="inp" type="time" name="out_time" /></label>
              <label className="fld full">ملاحظة<input className="inp" name="note" /></label>
            </div>
            <Submit>حفظ</Submit>
          </ActionForm>
        </div>
      </>
    );
  }

  const rows = emps.map((e) => ({ e, r: monthDays(e, day.slice(0, 7), data.punches, data.att).find((x) => x.day === day)! }));
  const prev = new Date(day + "T12:00:00Z"); prev.setUTCDate(prev.getUTCDate() - 1);
  const nxt = new Date(day + "T12:00:00Z"); nxt.setUTCDate(nxt.getUTCDate() + 1);
  const label = (r: (typeof rows)[number]["r"]) => r.leave ? <Tag tone="pu">مجاز — {r.leave}</Tag> : r.present ? (r.outMin == null ? <Tag tone="in">داخل الدوام</Tag> : <Tag tone="ok">داوم</Tag>) : r.off ? <Tag tone="mu">عطلة أسبوعية</Tag> : r.before ? <Tag tone="mu">قبل التعيين</Tag> : r.absent ? <Tag tone="er">غائب</Tag> : <Tag tone="wn">لسا ما بصم</Tag>;
  return (
    <>
      <PageHead title={`دوام ${WEEKDAYS[new Date(day + "T12:00:00Z").getUTCDay()]} ${dshow(day)}`} sub="اكبس على اسم الموظف عشان تشوف دوامه بالتفصيل وراتبه وإجازاته هالشهر." />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <Link href={`/hr/attendance?d=${prev.toISOString().slice(0, 10)}`} className="btn">→ اليوم السابق</Link>
          <label className="fld">اليوم<input className="inp" type="date" name="d" defaultValue={day} max={t} /></label>
          <button className="btn">عرض</button>
          {day < t ? <Link href={`/hr/attendance?d=${nxt.toISOString().slice(0, 10)}`} className="btn">اليوم التالي ←</Link> : null}
          {day !== t ? <Link href="/hr/attendance" className="btn">اليوم</Link> : null}
        </form>
        {rows.length === 0 ? <Empty>ما في موظفين — ضيفهم من تبويب الموظفون</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>رقم البصمة</th><th>الحالة</th><th>من الساعة</th><th>للساعة</th><th>ساعات الدوام</th><th>تأخير</th><th>إضافي</th></tr></thead>
            <tbody>{rows.map(({ e, r }) => (
              <tr key={e.id} className={`clk${r.leave ? " lv" : r.absent ? " abs" : r.off ? " off" : ""}`}>
                <td><Link href={`/hr/attendance/${e.id}?m=${day.slice(0, 7)}`} style={{ fontWeight: 700 }}>{e.name}</Link><div className="daycell">{e.job ?? ""}</div></td>
                <td className="num">{e.fingerprint_id ?? "—"}</td>
                <td>{label(r)}{r.manual ? <> <Tag tone="mu">يدوي</Tag></> : null}</td>
                <td className="num">{hhmm(r.inMin)}</td><td className="num">{hhmm(r.outMin)}</td>
                <td>{r.worked ? hrs(r.worked) : "—"}</td>
                <td className={r.late ? "late" : ""}>{r.late ? `${r.late} د` : "—"}</td>
                <td>{r.ot ? hrs(r.ot) : "—"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <div className="sub" style={{ textAlign: "start" }}>
          داوموا: {rows.filter((x) => x.r.present).length} · مجازين: {rows.filter((x) => x.r.leave).length} · غائبين: {rows.filter((x) => x.r.absent).length}
        </div>
      </div>
    </>
  );
}
