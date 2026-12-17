import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function HrLayout({ children }: { children: React.ReactNode }) {
  await requireModule("hr");
  return (
    <>
      <ModuleTop title="الموظفون والرواتب" tabs={[{ href: "/hr", label: "الموظفون", exact: true }, { href: "/hr/attendance", label: "الدوام" }, { href: "/hr/leaves", label: "الإجازات" }, { href: "/hr/payroll", label: "مسير الرواتب" }]} />
      <div className="page">{children}</div>
    </>
  );
}
