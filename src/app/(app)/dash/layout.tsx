import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  await requireModule("dash");
  return (
    <>
      <ModuleTop title="لوحة القيادة" tabs={[
        { href: "/dash", label: "نظرة عامة", exact: true },
        { href: "/dash/alerts", label: "المتأخرة والمستعجلة" },
        { href: "/dash/activity", label: "آخر النشاطات" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
