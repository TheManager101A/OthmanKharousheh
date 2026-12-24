import { Suspense } from "react";
import { QueryTop } from "@/components/nav";
import { canEdit, requireModule } from "@/lib/auth";
import { SUPPORT_VIEWS } from "@/lib/meta";

export default async function SupportLayout({ children }: { children: React.ReactNode }) {
  const me = await requireModule("support");
  const top = <QueryTop title="الدعم الفني والكفالة" base="/support" param="v" def="open" tabs={SUPPORT_VIEWS} canNew={canEdit(me, "support") ? "＋ طلبية دعم فني جديدة" : undefined} links={[{ href: "/support/search", label: "🔎 بحث شامل" }, { href: "/support/board", label: "📋 لوحة الطلبيات" }, { href: "/support/notes", label: "📝 ملاحظات الطلبيات" }]} />;
  return (
    <>
      <Suspense fallback={<div className="topbar noprint"><div className="ttl">الدعم الفني والكفالة</div><div className="tabs" /></div>}>{top}</Suspense>
      <div className="page">{children}</div>
    </>
  );
}
