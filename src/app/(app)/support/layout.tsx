import { ModuleTop } from "@/components/nav";
import { canEdit, requireModule } from "@/lib/auth";

export default async function SupportLayout({ children }: { children: React.ReactNode }) {
  const me = await requireModule("support");
  return (
    <>
      <ModuleTop title="الدعم الفني ومتابعة الزبائن" tabs={[
        { href: "/support", label: "التذاكر المفتوحة", exact: true },
        { href: "/support/all", label: "كل التذاكر" },
        ...(canEdit(me, "support") ? [{ href: "/support/new", label: "＋ تذكرة جديدة" }] : []),
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
