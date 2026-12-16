import { ActionForm, Submit } from "@/components/forms";
import { Empty, Kpi, Money, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { saveEmployee, toggleEmployee } from "./actions";

type E = { id?: string; name: string; job: string | null; dept: string | null; phone: string | null; base_salary: number; allowance: number };
function EmpFields({ e }: { e?: E }) {
  return (
    <div className="frm">
      {e?.id ? <input type="hidden" name="id" value={e.id} /> : null}
      <label className="fld">الاسم<input className="inp" name="name" defaultValue={e?.name} required /></label>
      <label className="fld">الوظيفة<input className="inp" name="job" defaultValue={e?.job ?? ""} /></label>
      <label className="fld">القسم<input className="inp" name="dept" defaultValue={e?.dept ?? ""} placeholder="نجارة / تنجيد / دهان / مكتب…" /></label>
      <label className="fld">الهاتف<input className="inp" name="phone" defaultValue={e?.phone ?? ""} dir="ltr" /></label>
      <label className="fld">الراتب الأساسي ₪<input className="inp" type="number" min="0" step="any" name="base_salary" defaultValue={e?.base_salary ?? 0} /></label>
      <label className="fld">البدلات ₪<input className="inp" type="number" min="0" step="any" name="allowance" defaultValue={e?.allowance ?? 0} /></label>
    </div>
  );
}

export default async function Employees() {
  const me = await requireModule("hr");
  const ed = canEdit(me, "hr");
  const sb = await db();
  const { data } = await sb.from("kh_employees").select("*").order("active", { ascending: false }).order("name");
  const rows = data ?? [];
  const active = rows.filter((e) => e.active);
  return (
    <>
      <PageHead title="الموظفون" sub="عمال المنجرة والمكتب والسائقين. حسابات الدخول للنظام منفصلة وبتنعمل من «الإعدادات والصلاحيات»." />
      <div className="kpis">
        <Kpi label="موظفون فعّالون" value={active.length} />
        <Kpi label="مجموع الرواتب الأساسية" value={<Money v={active.reduce((a, e) => a + Number(e.base_salary) + Number(e.allowance), 0)} />} />
      </div>
      <div className="card">
        {rows.length === 0 ? <Empty>لا موظفين</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>الوظيفة</th><th>القسم</th><th>الهاتف</th><th>الأساسي</th><th>البدلات</th><th></th></tr></thead>
            <tbody>{rows.map((e) => (
              <tr key={e.id} style={{ opacity: e.active ? 1 : 0.5 }}>
                <td><b>{e.name}</b></td><td>{e.job ?? "—"}</td><td>{e.dept ?? "—"}</td><td className="num">{e.phone ?? "—"}</td><td><Money v={e.base_salary} /></td><td><Money v={e.allowance} /></td>
                <td>{ed ? (
                  <details><summary className="btn sm">تعديل</summary>
                    <div className="card" style={{ position: "absolute", zIndex: 5, width: "min(560px, 90vw)", insetInlineEnd: 30, boxShadow: "0 10px 30px rgba(0,0,0,.15)" }}>
                      <ActionForm action={saveEmployee}><EmpFields e={e} /><Submit>حفظ</Submit></ActionForm>
                      <form action={toggleEmployee}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="active" value={String(!e.active)} /><button className="btn sm dng">{e.active ? "إيقاف الموظف" : "إعادة تفعيل"}</button></form>
                    </div>
                  </details>
                ) : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {ed ? <div className="card" style={{ maxWidth: 820 }}><h2>موظف جديد</h2><ActionForm action={saveEmployee} resetOnOk><EmpFields /><Submit>إضافة</Submit></ActionForm></div> : null}
    </>
  );
}
