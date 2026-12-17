import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function ProductionLayout({ children }: { children: React.ReactNode }) {
  await requireModule("prod");
  return (
    <>
      <ModuleTop title="الإنتاج ونقاط العمل" tabs={[
        { href: "/production", label: "نقاط العمل (الأقسام)", exact: true },
        { href: "/production/tasks", label: "المهام اليومية" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
