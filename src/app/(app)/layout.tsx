import Link from "next/link";
import { redirect } from "next/navigation";
import { SideNav } from "@/components/nav";
import { canView, getMe } from "@/lib/auth";
import { MODULES, roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.mustChangePassword) redirect("/change-password");
  const sb = await db();
  const counts: Record<string, number> = {};
  if (canView(me, "dash")) {
    const { count } = await sb.from("kh_decisions").select("id", { count: "exact", head: true }).eq("status", "pend");
    counts.dash = count ?? 0;
  }
  if (canView(me, "support")) {
    const { count } = await sb.from("kh_tickets").select("id", { count: "exact", head: true }).in("status", ["new", "in_progress", "waiting"]);
    counts.support = count ?? 0;
  }
  if (canView(me, "inv")) {
    const { count } = await sb.from("kh_orders").select("id", { count: "exact", head: true }).eq("mfg_ready", "yes").is("wh_received_at", null).eq("cancelled", false).neq("loaded", "yes");
    counts.inv = count ?? 0;
  }
  const items = MODULES.filter((m) => canView(me, m.key)).map((m) => ({ href: m.href, label: m.label, icon: m.icon, count: counts[m.key] }));
  return (
    <>
      <input type="checkbox" id="menu-tg" className="menu-tg" aria-label="فتح القائمة" />
      <div className="mtop noprint"><label htmlFor="menu-tg">☰</label><b>مفروشات عثمان خروشة</b><span className="sub">{roleLabel(me.role)}</span></div>
      <div className="app">
        <aside className="side noprint">
          <Link href="/" className="brand"><div className="logo">خ</div><div><b>عثمان خروشة</b><small>للمفروشات والأثاث الفاخر</small></div></Link>
          <SideNav items={items} />
          <div className="me">
            <span>مسجّل الدخول</span>
            <b>{me.name}</b>
            <span>{roleLabel(me.role)}</span>
            <span className="num" style={{ textAlign: "start" }}>{me.email}</span>
            <div className="rowb" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}>
              <Link href="/change-password" className="linkbtn">تغيير كلمة المرور</Link>
              <form action={signOut}><button className="linkbtn" style={{ color: "var(--er)" }}>خروج</button></form>
            </div>
            <span dir="ltr" style={{ fontSize: 11, textAlign: "start" }}>Built by <b style={{ fontSize: 11 }}>The Manager</b></span>
          </div>
        </aside>
        <label htmlFor="menu-tg" className="scrim" aria-hidden="true" />
        <main className="main">{children}</main>
      </div>
    </>
  );
}
