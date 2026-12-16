import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { getMe, landing } from "@/lib/auth";
import { ROLES } from "@/lib/meta";
import { signIn } from "./actions";

export default async function LoginPage() {
  const me = await getMe();
  if (me) redirect(me.mustChangePassword ? "/change-password" : landing(me));
  return (
    <div className="login">
      <div className="l">
        <div className="brand"><div className="logo">خ</div><div><b>مفروشات عثمان خروشة</b><small>نظام إدارة الشركة والمنجرة</small></div></div>
        <div>
          <h1 style={{ fontSize: 32 }}>تسجيل الدخول</h1>
          <p style={{ color: "var(--mu)", lineHeight: 1.8, margin: "8px 0 0" }}>ادخل ببريدك وكلمة المرور. كل موظف بيشوف الأقسام المسموحة لدوره فقط.</p>
        </div>
        <ActionForm action={signIn} style={{ maxWidth: 440 }}>
          <label className="fld">البريد الإلكتروني<input className="inp" style={{ height: 48, direction: "ltr", textAlign: "start" }} name="email" type="email" autoComplete="username" required /></label>
          <label className="fld">كلمة المرور<input className="inp" style={{ height: 48, direction: "ltr", textAlign: "start" }} name="password" type="password" autoComplete="current-password" required /></label>
          <Submit className="btn pri">دخول</Submit>
        </ActionForm>
      </div>
      <div className="r">
        <h2 style={{ fontSize: 19 }}>الأدوار في النظام</h2>
        <p className="sub" style={{ margin: 0 }}>المدير العام يحدد صلاحيات كل دور من «الإعدادات والصلاحيات».</p>
        {ROLES.map((r) => (
          <div key={r.key} className="rowb" style={{ background: "#fff", border: "1px solid var(--bd)", borderRadius: 12, padding: "10px 14px" }}>
            <b>{r.label}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
