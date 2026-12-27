import Link from "next/link";
import { redirect } from "next/navigation";
import { SideNav } from "@/components/nav";
import { LangSwitch } from "@/components/lang";
import { ChatDock } from "@/components/chat-dock";
import { AutoFilter } from "@/components/auto-filter";
import { TableScroll } from "@/components/table-scroll";
import { cookies } from "next/headers";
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
  if (canView(me, "support")) {
    const { count } = await sb.from("kh_tickets").select("id", { count: "exact", head: true }).in("status", ["new", "in_progress", "waiting"]);
    counts.support = count ?? 0;
  }
  if (canView(me, "dash")) {
    // تنبيهات المدير: طلبيات قرّب موعدها (15 يوم) ولسا ما بلّشت + ملاحظات الدعم الجديدة
    const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
    const in15 = new Date(Date.parse(t + "T12:00:00Z") + 15 * 864e5).toISOString().slice(0, 10);
    const [r, n, pa, pe] = await Promise.all([
      sb.from("kh_orders_v").select("id", { count: "exact", head: true }).in("stage", ["new", "fabric_wait"]).gte("due_date", t).lte("due_date", in15),
      sb.from("kh_order_notes").select("id", { count: "exact", head: true }).is("seen_at", null),
      sb.from("kh_orders").select("id", { count: "exact", head: true }).eq("approved", false).eq("cancelled", false),
      sb.from("kh_order_edits").select("id", { count: "exact", head: true }).eq("status", "pend"),
    ]);
    counts.dash = (r.count ?? 0) + (n.count ?? 0) + (me.role === "gm" ? (pa.count ?? 0) + (pe.count ?? 0) : 0);
  }
  // مخزن المنجرة جزء من قسم المنجرة: أمين المخزن بيشوف القسم حتى لو ما عنده صلاحية الإنتاج.
  const items = MODULES.filter((m) => m.inSide !== false && (canView(me, m.key) || (m.key === "prod" && canView(me, "inv"))))
    .map((m) => ({ href: m.key === "prod" && !canView(me, "prod") ? "/production/materials" : m.href, label: m.label, icon: m.icon, count: counts[m.key] }));
  // الرسائل الداخلية لكل الموظفين
  const { data: unread } = await sb.rpc("kh_unread_count");
  const lang = (await cookies()).get("kh_lang")?.value === "he" ? "he" : "ar";
  return (
    <>
      <input type="checkbox" id="menu-tg" className="menu-tg" aria-label="فتح القائمة" />
      <div className="mtop noprint"><label htmlFor="menu-tg">☰</label><b>مفروشات عثمان خروشة</b><span className="sub">{roleLabel(me.role)}</span></div>
      <div className="app">
        <aside className="side noprint">
          <Link href="/" className="brand"><img src="/logo.png" alt="شعار خروشة" className="logo-img" /><div><b>عثمان خروشة</b><small>للمفروشات والأثاث الفاخر</small></div></Link>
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
            <LangSwitch lang={lang} />
            <a className="credit" href="https://themanager101.com/ar" target="_blank" rel="noopener">تم تطوير النظام بواسطة <b>THE MANAGER</b></a>
          </div>
        </aside>
        <label htmlFor="menu-tg" className="scrim" aria-hidden="true" />
        <main className="main">{children}</main>
      </div>
      <ChatDock initialUnread={Number(unread ?? 0)} />
      <AutoFilter />
      <TableScroll />
    </>
  );
}
