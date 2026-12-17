import { ActionForm, Submit } from "@/components/forms";
import { Empty, Kpi, Opts, PageHead, Tag } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { LEAVE_TYPES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { decideLeave, requestLeave } from "../actions";

const ST: Record<string, [string, string]> = { pend: ["بانتظار الاعتماد", "wn"], ok: ["معتمدة", "ok"], no: ["مرفوضة", "er"] };

export default async function Leaves() {
  const me = await requireModule("hr");
  const sb = await db();
  const [{ data: leaves }, { data: emps }] = await Promise.all([
    sb.from("kh_leaves").select("*, kh_employees(name)").order("created_at", { ascending: false }).limit(200),
    sb.from("kh_employees").select("id, name").eq("active", true).order("name"),
  ]);
  const ap = canAppr(me, "hr");
  const rows = leaves ?? [];
  return (
    <>
      <PageHead title="الإجازات" sub="طلب الإجازة بيوصل للمدير في «قرارات بانتظارك». عند الاعتماد بتتسجّل الأيام «إجازة» في الدوام تلقائياً." />
      <div className="kpis">
        <Kpi label="بانتظار الاعتماد" value={rows.filter((l) => l.status === "pend").length} alert={rows.some((l) => l.status === "pend")} />
        <Kpi label="معتمدة" value={rows.filter((l) => l.status === "ok").length} />
      </div>
      <div className="grid g21">
        <div className="card">
          {rows.length === 0 ? <Empty>لا طلبات إجازة</Empty> : rows.map((l) => (
            <div key={l.id} className="rowb" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <span><b>{(l.kh_employees as { name: string } | null)?.name ?? "—"}</b> <span className="sub">{l.days} أيام · {l.type} · من {dshow(l.from_day)}</span></span>
              {l.status === "pend" && ap ? (
                <span className="acts">
                  <form action={decideLeave}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="ok" value="1" /><button className="btn sm pri">✓ اعتماد</button></form>
                  <form action={decideLeave}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="ok" value="0" /><button className="btn sm dng">✕ رفض</button></form>
                </span>
              ) : <Tag tone={ST[l.status][1]}>{ST[l.status][0]}</Tag>}
            </div>
          ))}
        </div>
        {canEdit(me, "hr") ? (
          <div className="card"><h2>طلب إجازة</h2>
            <ActionForm action={requestLeave} resetOnOk>
              <div className="frm">
                <label className="fld">الموظف<select className="sel" name="employee_id" required><Opts empty="—" list={(emps ?? []).map((e) => [e.id, e.name])} /></select></label>
                <label className="fld">النوع<select className="sel" name="type"><Opts list={LEAVE_TYPES.map((t) => [t, t])} /></select></label>
                <label className="fld">من تاريخ<input className="inp" type="date" name="from_day" defaultValue={today()} required /></label>
                <label className="fld">عدد الأيام<input className="inp" type="number" min="1" name="days" defaultValue={1} required /></label>
              </div>
              <Submit>إرسال الطلب</Submit>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}
