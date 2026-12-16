import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireModule("settings");
  return (
    <>
      <ModuleTop title="الإعدادات والصلاحيات" tabs={[
        { href: "/settings", label: "حسابات الدخول", exact: true },
        { href: "/settings/perms", label: "مصفوفة الصلاحيات" },
        { href: "/settings/lists", label: "الورش والمخازن" },
        { href: "/settings/company", label: "بيانات الشركة والضريبة" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
