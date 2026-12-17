import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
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
      <section className="lg-side">
        <div className="lg-brand"><div className="lg-logo">خ</div><div><b>عثمان خروشة</b><small>للمفروشات والأثاث الفاخر</small></div></div>
        <div className="lg-hero">
          <h2>كل شغل الشركة<br />بمكان واحد</h2>
          <p>من أول ما تنكتب الطلبية، للمنجرة، للمخزن، لباب الزبون.</p>
          <ul>
            <li><i>🪚</i>الطلبيات والإنتاج بالمنجرة خطوة بخطوة</li>
            <li><i>🚚</i>النقل والتوصيل وكفالة الزبائن</li>
            <li><i>📊</i>المالية والرواتب والدوام بالبصمة</li>
          </ul>
        </div>
        <small className="lg-foot">© {new Date().getFullYear()} مفروشات عثمان خروشة</small>
      </section>
      <section className="lg-main">
        <div className="lg-card">
          <div className="lg-mbrand"><div className="lg-logo sm">خ</div><b>مفروشات عثمان خروشة</b></div>
          <h1>{greet}</h1>
          <p className="lg-sub">{last ? "دخّل كلمة السر وكمّل شغلك." : "سجّل دخولك بإيميل الشغل وكلمة السر."}</p>
          <LoginForm action={signIn} last={last} forget={forgetLast} />
          <a className="lg-credit" href="https://themanager101.com/ar" target="_blank" rel="noopener">تم تطوير النظام بواسطة <b>THE MANAGER</b> · ذا مانجر</a>
        </div>
      </section>
    </main>
  );
}
