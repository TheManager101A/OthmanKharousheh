import Link from "next/link";
import { ActionForm, PrintButton, Submit } from "@/components/forms";
import { Empty, PageHead, Tag } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { WorkshopPlan } from "@/components/workshop-plan";
import { addDays, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { saveDayTasks } from "../actions";

const RES: Record<string, [string, string]> = { done: ["تمت", "ok"], partial: ["جزئياً", "wn"], not: ["لم تتم", "er"] };
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export default async function DayTasks({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireModule("prod");
  const sp = await searchParams;
  const t = today(), tomorrow = addDays(t, 1);
  const day = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : tomorrow;
  const ed = canEdit(me, "prod");
  const sb = await db();
  const [{ data: emps }, { data: tasks }] = await Promise.all([
    sb.from("kh_employees").select("id, name, job").eq("active", true).order("name"),
    sb.from("kh_tasks").select("*").eq("day", day),
  ]);
  const byEmp = new Map((tasks ?? []).map((k) => [k.employee_id, k]));
  const wd = DAYS[new Date(day + "T12:00:00Z").getUTCDay()];
  const done = (tasks ?? []).filter((k) => k.result === "done").length;
  return (
    <>
      <PageHead title={`مهام يوم ${wd} ${day}`} sub="اكتب مهمة كل موظف لليوم الجاي بكتابة حرة. وآخر اليوم ارجع لنفس اليوم وعلّم لكل موظف: تمت، جزئياً، أو لم تتم، مع ملاحظة.">
        <div className="fl noprint">
          <Link href={`/production/tasks?day=${t}`} className={`pill${day === t ? " on" : ""}`}>اليوم (متابعة الإنجاز)</Link>
          <Link href={`/production/tasks?day=${tomorrow}`} className={`pill${day === tomorrow ? " on" : ""}`}>بكرة (تخطيط)</Link>
          <form method="get" className="fl"><input className="inp" type="date" name="day" defaultValue={day} style={{ height: 32 }} /></form>
          <PrintButton label="🖨 طباعة" />
        </div>
      </PageHead>
      <WorkshopPlan canDone={ed} canSet={canAppr(me, "settings")} />
      <h2 style={{ margin: "18px 0 0" }}>مهام الموظفين</h2>
      {(tasks ?? []).length ? <div className="fl noprint"><Tag tone="mu">{(tasks ?? []).length} موظف عليهم مهام</Tag><Tag tone="ok">{done} أنجزوا</Tag></div> : null}
      {(emps ?? []).length === 0 ? <Empty>أضف الموظفين أولاً من «الموظفون والرواتب»</Empty> : (
        <ActionForm action={saveDayTasks}>
          <input type="hidden" name="day" value={day} />
          <div className="card" style={{ padding: 10 }}>
            <div className="tw"><table className="xl">
              <thead><tr><th style={{ width: 160 }}>الموظف</th><th>المهام (كتابة حرة)</th><th style={{ width: 130 }}>الإنجاز آخر اليوم</th><th style={{ width: 200 }}>ملاحظة</th></tr></thead>
              <tbody>{(emps ?? []).map((e) => {
                const k = byEmp.get(e.id);
                return (
                  <tr key={e.id}>
                    <td><input type="hidden" name="emp" value={e.id} /><b>{e.name}</b><div className="sub">{e.job ?? ""}</div></td>
                    <td className="wrap"><textarea name="text" defaultValue={k?.title ?? ""} disabled={!ed} style={{ minHeight: 60, border: "1px solid var(--line)" }} placeholder="شو مهمته؟" /></td>
                    <td><select className="sel" name="result" defaultValue={k?.result ?? ""} disabled={!ed} style={{ width: "100%" }}><option value="">—</option>{Object.entries(RES).map(([v, [l]]) => <option key={v} value={v}>{l}</option>)}</select>{k?.result ? <div style={{ marginTop: 4 }}><Tag tone={RES[k.result][1]}>{RES[k.result][0]}</Tag></div> : null}</td>
                    <td><input className="inp" name="note" defaultValue={k?.note ?? ""} disabled={!ed} style={{ width: "100%" }} /></td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          </div>
          {ed ? <div className="noprint"><Submit>حفظ مهام اليوم</Submit></div> : null}
        </ActionForm>
      )}
    </>
  );
}
