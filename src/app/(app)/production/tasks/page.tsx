import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Empty, Opts, PageHead, PrioTag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { today } from "@/lib/format";
import { PRIORITY } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addTask, removeTask, toggleTask } from "../actions";

export default async function Tasks({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireModule("prod");
  const sp = await searchParams;
  const day = sp.day || today();
  const ed = canEdit(me, "prod");
  const sb = await db();
  const [{ data: tasks }, { data: emps }] = await Promise.all([
    sb.from("kh_tasks").select("*").or(`day.eq.${day},and(day.lt.${day},done.eq.false)`).order("done").order("due_time", { nullsFirst: false }),
    sb.from("kh_employees").select("id, name").eq("active", true).order("name"),
  ]);
  const name = (id: string | null) => (emps ?? []).find((e) => e.id === id)?.name ?? "—";
  return (
    <>
      <PageHead title="المهام اليومية" sub="مهام الورشة والمخزن لليوم، والمهام المتأخرة من الأيام السابقة اللي ما انعملت.">
        <form method="get" className="fl"><input className="inp" type="date" name="day" defaultValue={day} style={{ height: 32 }} /><button className="btn sm">عرض</button></form>
      </PageHead>
      <div className="grid g21">
        <div className="card">
          {(tasks ?? []).length === 0 ? <Empty>لا مهام لهذا اليوم</Empty> : (tasks ?? []).map((k) => (
            <div key={k.id} className="rowb" style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
              <form action={toggleTask} className="chk" style={{ flex: "1 1 240px" }}>
                <input type="hidden" name="id" value={k.id} /><input type="hidden" name="done" value={String(!k.done)} />
                <button className="cell" disabled={!ed} style={{ width: 28, minWidth: 28, background: k.done ? "#e3f1ea" : "#efe6d6", color: k.done ? "#2f7d5b" : "#6b5a48" }}>{k.done ? "✓" : ""}</button>
                <span style={k.done ? { textDecoration: "line-through", color: "var(--mu)" } : undefined}>{k.title}</span>
              </form>
              <span className="sub">{name(k.employee_id)} · {k.due_time ?? ""}{k.day < day ? ` · من ${k.day.slice(5)}` : ""}</span>
              <PrioTag p={k.priority} />
              {ed ? <form action={removeTask}><input type="hidden" name="id" value={k.id} /><ConfirmButton message="حذف المهمة؟">✕</ConfirmButton></form> : null}
            </div>
          ))}
        </div>
        {ed ? (
          <div className="card"><h2>مهمة جديدة</h2>
            <ActionForm action={addTask} resetOnOk>
              <label className="fld">المهمة<input className="inp" name="title" required /></label>
              <div className="frm">
                <label className="fld">الموظف<select className="sel" name="employee_id"><Opts empty="—" list={(emps ?? []).map((e) => [e.id, e.name])} /></select></label>
                <label className="fld">حتى الساعة<input className="inp" type="time" name="due_time" defaultValue="16:00" /></label>
                <label className="fld">الأولوية<select className="sel" name="priority"><Opts list={Object.entries(PRIORITY).map(([k, v]) => [k, v.label])} /></select></label>
                <label className="fld">اليوم<input className="inp" type="date" name="day" defaultValue={day} /></label>
              </div>
              <Submit>إضافة</Submit>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}
