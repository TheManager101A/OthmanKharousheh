import { ActionForm, Submit } from "@/components/forms";
import { Opts, PageHead, Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { ROLES, roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { createStaff, resetPassword, updateStaff } from "./actions";

export default async function Accounts() {
  const me = await requireModule("settings");
  const ap = canAppr(me, "settings");
  const sb = await db();
  const { data } = await sb.from("kh_staff").select("*").order("active", { ascending: false }).order("role");
  return (
    <>
      <PageHead title="حسابات الدخول" sub="كل موظف بيدخل ببريده وكلمة مروره، وبيشوف الأقسام حسب دوره في «مصفوفة الصلاحيات»." />
      <div className="card">
        <div className="tw"><table>
          <thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>الحالة</th>{ap ? <th></th> : null}</tr></thead>
          <tbody>{(data ?? []).map((s) => (
            <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
              <td><b>{s.full_name}</b>{s.phone ? <div className="sub num" style={{ textAlign: "start" }}>{s.phone}</div> : null}</td>
              <td className="num">{s.email}</td><td>{roleLabel(s.role)}</td>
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
                    <ActionForm action={resetPassword} resetOnOk>
                      <input type="hidden" name="id" value={s.id} />
                      <div className="fl"><input className="inp" name="password" placeholder="كلمة مرور مؤقتة (8+)" dir="ltr" required style={{ flex: 1 }} /><Submit className="btn">تعيين</Submit></div>
                    </ActionForm>
                  </div>
                </details>
              </td> : null}
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      {ap ? (
        <div className="card" style={{ maxWidth: 820 }}>
          <h2>حساب جديد</h2>
          <ActionForm action={createStaff} resetOnOk>
            <div className="frm">
              <label className="fld">الاسم<input className="inp" name="name" required /></label>
              <label className="fld">البريد الإلكتروني<input className="inp" name="email" type="email" dir="ltr" required /></label>
              <label className="fld">الدور<select className="sel" name="role"><Opts list={ROLES.map((r) => [r.key, r.label])} /></select></label>
              <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" /></label>
              <label className="fld">كلمة مرور مؤقتة<input className="inp" name="password" dir="ltr" required minLength={8} /></label>
            </div>
            <Submit>إنشاء الحساب</Submit>
          </ActionForm>
        </div>
      ) : null}
    </>
  );
}
