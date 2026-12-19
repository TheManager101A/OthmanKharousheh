import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function HrLayout({ children }: { children: React.ReactNode }) {
  await requireModule("hr");
  return (
    <>
      <ModuleTop title="الموظفون والرواتب" tabs={[
        { href: "/hr", label: "الموظفون" },
        { href: "/hr/attendance", label: "الدوام" },
        { href: "/hr/sheet", label: "جرد الدوام" },
        { href: "/hr/leaves", label: "الإجازات" },
        { href: "/hr/payroll", label: "مسير الرواتب" },
        { href: "/hr/gratuity", label: "الأتعاب ونهاية الخدمة" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
