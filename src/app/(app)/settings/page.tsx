import Link from "next/link";
import { ActionForm, AutoSelect, Submit } from "@/components/forms";
import { Empty, Opts, PageHead, SubNav, Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { ROLES, roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { createStaff, linkEmployee, resetPassword, updateStaff } from "./actions";

export default async function Accounts({ searchParams }: { searchParams: Promise<{ v?: string; emp?: string }> }) {
  const me = await requireModule("settings");
  const sp = await searchParams;
  const ap = canAppr(me, "settings");
  const v = sp.v === "new" && ap ? "new" : "list";
  const sb = await db();
  const [{ data }, { data: emps }] = await Promise.all([
    sb.from("kh_staff").select("*").order("active", { ascending: false }).order("role"),
    sb.from("kh_employees").select("id, name, job, phone, email, staff_id, active").order("name"),
  ]);
  const empOf = new Map((emps ?? []).filter((e) => e.staff_id).map((e) => [e.staff_id as string, e]));
  const free = (emps ?? []).filter((e) => !e.staff_id && e.active);
  const nav = (
    <SubNav items={[
      { href: "/settings", label: "كل الحسابات", on: v === "list" },
      ...(ap ? [{ href: "/settings?v=new", label: "＋ حساب دخول جديد", on: v === "new", add: true }] : []),
    ]} />
  );
  if (v === "new") {
    const pick = free.find((e) => e.id === sp.emp);
    return (
      <>
        <PageHead title="حساب دخول جديد" sub="اختار الموظف من قائمة الموظفين عشان ينربط الحساب بملفه، أو اتركه فاضي لحساب مش لموظف (زي المدير). الموظف بيغيّر كلمة المرور أول ما يدخل." />
        {nav}
        <div className="card" style={{ maxWidth: 820 }}>
          <form method="get" className="fl">
            <input type="hidden" name="v" value="new" />
            <label className="fld" style={{ flex: 1 }}>الموظف
              <AutoSelect name="emp" defaultValue={sp.emp ?? ""}><option value="">— بدون ربط بموظف —</option>{free.map((e) => <option key={e.id} value={e.id}>{e.name}{e.job ? ` — ${e.job}` : ""}</option>)}</AutoSelect>
            </label>
          </form>
          <ActionForm key={sp.emp ?? "none"} action={createStaff} resetOnOk>
            {pick ? <input type="hidden" name="employee_id" value={pick.id} /> : null}
            <div className="frm">
              <label className="fld">الاسم<input className="inp" name="name" required defaultValue={pick?.name ?? ""} /></label>
              <label className="fld">البريد الإلكتروني<input className="inp" name="email" type="email" dir="ltr" required defaultValue={pick?.email ?? ""} /></label>
              <label className="fld">الدور<select className="sel" name="role"><Opts list={ROLES.map((r) => [r.key, r.label])} /></select></label>
              <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" defaultValue={pick?.phone ?? ""} /></label>
              <label className="fld">كلمة مرور مؤقتة<input className="inp" name="password" dir="ltr" required minLength={8} autoComplete="new-password" /></label>
            </div>
            <Submit>إنشاء الحساب</Submit>
          </ActionForm>
        </div>
      </>
    );
  }
  const rows = data ?? [];
  return (
    <>
      <PageHead title="حسابات الدخول" sub="كل حساب بيدخل ببريده وكلمة مروره، وبيشوف الأقسام حسب دوره بصفحة «الصلاحيات». الحساب بينربط بملف الموظف بقسم الموظفين." />
      {nav}
      <div className="card">
        {rows.length === 0 ? <Empty>ما في حسابات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>ملف الموظف</th><th>الحالة</th>{ap ? <th></th> : null}</tr></thead>
            <tbody>{rows.map((s) => {
              const emp = empOf.get(s.id);
              return (
                <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                  <td><b>{s.full_name}</b>{s.phone ? <div className="sub num" style={{ textAlign: "start" }}>{s.phone}</div> : null}</td>
                  <td className="num">{s.email}</td><td>{roleLabel(s.role)}</td>
                  <td>{emp ? <Link href={`/hr/employees/${emp.id}`}>{emp.name}</Link> : <span className="sub">غير مربوط</span>}</td>
                  <td>{s.active ? <Tag tone="ok">فعّال</Tag> : <Tag tone="er">موقوف</Tag>}{s.must_change_password ? <> <Tag tone="wn">ينتظر تغيير كلمة المرور</Tag></> : null}</td>
                  {ap ? <td>
                    <details><summary className="btn sm">إدارة</summary>
                      <div className="card" style={{ position: "absolute", zIndex: 5, width: "min(520px, 90vw)", insetInlineEnd: 30, boxShadow: "0 10px 30px rgba(0,0,0,.15)" }}>
                        <ActionForm action={updateStaff}>
                          <input type="hidden" name="id" value={s.id} />
                          <div className="frm">
                            <label className="fld">الاسم<input className="inp" name="name" defaultValue={s.full_name} required /></label>
                            <label className="fld">الهاتف<input className="inp" name="phone" defaultValue={s.phone ?? ""} dir="ltr" /></label>
                            <label className="fld">الدور<select className="sel" name="role" defaultValue={s.role}><Opts list={ROLES.map((r) => [r.key, r.label])} /></select></label>
                            <label className="fld">الحالة<select className="sel" name="active" defaultValue={String(s.active)}><option value="true">فعّال</option><option value="false">موقوف</option></select></label>
                          </div>
                          <Submit>حفظ</Submit>
                        </ActionForm>
                        <hr className="sep" />
                        <form action={linkEmployee} className="fl">
                          <input type="hidden" name="staff_id" value={s.id} />
                          <select className="sel" name="employee_id" defaultValue={emp?.id ?? ""} style={{ flex: 1 }}>
                            <option value="">— بدون ربط بموظف —</option>
                            {emp ? <option value={emp.id}>{emp.name}</option> : null}
                            {free.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                          </select>
                          <button className="btn">ربط بالموظف</button>
                        </form>
                        <hr className="sep" />
                        <ActionForm action={resetPassword} resetOnOk>
                          <input type="hidden" name="id" value={s.id} />
                          <div className="fl"><input className="inp" name="password" placeholder="كلمة مرور مؤقتة (8+)" dir="ltr" required style={{ flex: 1 }} autoComplete="new-password" /><Submit className="btn">تعيين</Submit></div>
                        </ActionForm>
                      </div>
                    </details>
                  </td> : null}
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
