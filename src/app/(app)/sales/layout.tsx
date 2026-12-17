import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function SalesLayout({ children }: { children: React.ReactNode }) {
  await requireModule("pos");
  return (
    <>
      <ModuleTop title="المبيعات" tabs={[
        { href: "/sales", label: "سجل المبيعات", exact: true },
        { href: "/sales/monthly", label: "الجرد الشهري" },
        { href: "/sales/customers", label: "جرد الزبائن" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
