import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { LangSwitch } from "@/components/lang";
import { getMe, landing } from "@/lib/auth";
import { LAST_COOKIE, readLast } from "@/lib/session";
import { forgetLast, signIn } from "./actions";

export default async function LoginPage() {
  const me = await getMe();
  if (me) redirect(me.mustChangePassword ? "/change-password" : landing(me));
  const last = readLast((await cookies()).get(LAST_COOKIE)?.value);
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "numeric", hour12: false }).format(new Date()));
  const greet = h < 12 ? "صباح الخير" : h < 18 ? "مساء الخير" : "مساء النور";
  return (
    <main className="lg">
      <div className="lg-deco" aria-hidden="true"><span /><span /><span /></div>
      <div className="lg-mark" aria-hidden="true" />
      <div className="lg-wrap">
        <section className="lg-side">
          <img src="/logo.png" alt="شعار مفروشات خروشة" className="lg-logo-img" />
          <div className="lg-name"><b>مفروشات عثمان خروشة</b><small>للمفروشات والأثاث الفاخر</small></div>
          <h2>كل شغل الشركة<br /><em>بمكان واحد</em></h2>
          <p>من أول ما تنكتب الطلبية، للمنجرة، للمخزن، لباب الزبون.</p>
          <ul className="lg-chips">
            <li><i>🪚</i>الطلبيات والإنتاج</li>
            <li><i>🚚</i>النقل والتوصيل</li>
            <li><i>🛡️</i>الدعم والكفالة</li>
            <li><i>📊</i>المالية والرواتب</li>
          </ul>
        </section>
        <section className="lg-card">
          <h1>{greet} 👋</h1>
          <p className="lg-sub">{last ? "دخّل كلمة السر وكمّل شغلك." : "سجّل دخولك بإيميل الشغل وكلمة السر."}</p>
          <LoginForm action={signIn} last={last} forget={forgetLast} />
          <LangSwitch lang={(await cookies()).get("kh_lang")?.value === "he" ? "he" : "ar"} />
        </section>
      </div>
      <footer className="lg-foot">
        <span>© {new Date().getFullYear()} مفروشات عثمان خروشة</span>
        <a href="https://themanager101.com/ar" target="_blank" rel="noopener">تم تطوير النظام بواسطة <b>THE MANAGER</b> · ذا مانجر</a>
      </footer>
    </main>
  );
}
