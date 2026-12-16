import { ActionForm, Submit } from "@/components/forms";
import { Empty, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { monthRange } from "@/lib/finance";
import { today } from "@/lib/format";
import { ATT_STATUS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { saveAttendance } from "../actions";

const BG: Record<string, string> = { p: "#e3f1ea", l: "#f8ebd0", a: "#f6e3e3", o: "#e2ecf5", v: "#eae3f5" };

export default async function Attendance({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requireModule("hr");
  const { m } = await searchParams;
  const r = monthRange(m);
  const sb = await db();
  const [{ data: emps }, { data: att }] = await Promise.all([
    sb.from("kh_employees").select("id, name").eq("active", true).order("name"),
    sb.from("kh_attendance").select("employee_id, day, status, value, note").gte("day", r.from).lte("day", r.to),
  ]);
  const t = today();
  const days = Array.from({ length: Number(r.to.slice(8)) }, (_, i) => `${r.month}-${String(i + 1).padStart(2, "0")}`);
  const map = new Map((att ?? []).map((a) => [`${a.employee_id}|${a.day}`, a]));
  const isFri = (d: string) => new Date(d + "T12:00:00Z").getUTCDay() === 5;
  return (
    <>
      <PageHead title={`الدوام — ${r.month}`} sub="الافتراضي «حاضر». سجّل بس الاستثناءات: تأخير (بالدقائق)، غياب، إضافي (بالساعات)، إجازة. الجمعة عطلة.">
        <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} /><button className="btn sm">عرض</button></form>
      </PageHead>
      {canEdit(me, "hr") ? (
        <div className="card"><h2>تسجيل دوام</h2>
          <ActionForm action={saveAttendance}>
            <div className="frm">
              <label className="fld">الموظف<select className="sel" name="employee_id" required><Opts empty="—" list={(emps ?? []).map((e) => [e.id, e.name])} /></select></label>
              <label className="fld">التاريخ<input className="inp" type="date" name="day" defaultValue={t} required /></label>
              <label className="fld">الحالة<select className="sel" name="status"><Opts list={Object.entries(ATT_STATUS).map(([k, v]) => [k, v.label])} /></select></label>
              <label className="fld">دقائق التأخير / ساعات الإضافي<input className="inp" type="number" min="0" step="any" name="value" defaultValue={0} /></label>
              <label className="fld">ملاحظة<input className="inp" name="note" /></label>
            </div>
            <Submit>حفظ</Submit>
          </ActionForm>
        </div>
      ) : null}
      <div className="card" style={{ padding: 10 }}>
        <div className="fl">{Object.entries(ATT_STATUS).map(([k, v]) => <Tag key={k} tone={v.tone}>{v.label}</Tag>)}</div>
        {(emps ?? []).length === 0 ? <Empty>أضف موظفين أولاً</Empty> : (
          <div className="tw"><table className="xl">
            <thead><tr><th>الموظف</th>{days.map((d) => <th key={d} style={isFri(d) ? { background: "#efe6d6" } : undefined}>{Number(d.slice(8))}</th>)}</tr></thead>
            <tbody>{(emps ?? []).map((e) => (
              <tr key={e.id}><td><b>{e.name}</b></td>
                {days.map((d) => {
                  const a = map.get(`${e.id}|${d}`);
                  const fut = d > t, fri = isFri(d);
                  const s = a?.status ?? (fut || fri ? "" : "p");
                  return <td key={d} title={a?.note ?? ""} style={{ textAlign: "center", padding: 3, background: fri ? "#efe6d6" : s ? BG[s] : undefined, fontSize: 11, fontWeight: 700, opacity: fut ? 0.4 : 1 }}>
                    {fri ? "" : a ? (a.status === "l" ? `${Number(a.value)}د` : a.status === "o" ? `${Number(a.value)}س` : ATT_STATUS[a.status].label.slice(0, 2)) : fut ? "" : "✓"}
                  </td>;
                })}
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
