import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { getMe } from "@/lib/auth";
import { changePassword } from "../login/actions";

export default async function ChangePasswordPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="card" style={{ width: "min(440px, 100%)" }}>
        <div className="brand"><div className="logo">خ</div><div><b>{me.name}</b><small>{me.email}</small></div></div>
        <h2>{me.mustChangePassword ? "اختر كلمة مرور جديدة قبل المتابعة" : "تغيير كلمة المرور"}</h2>
        <ActionForm action={changePassword}>
          <label className="fld">كلمة المرور الجديدة<input className="inp" name="password" type="password" autoComplete="new-password" required /></label>
          <label className="fld">تأكيد كلمة المرور<input className="inp" name="confirm" type="password" autoComplete="new-password" required /></label>
          <Submit>حفظ</Submit>
        </ActionForm>
        {!me.mustChangePassword ? <a className="sub" href="/">رجوع</a> : null}
      </div>
    </div>
  );
}
