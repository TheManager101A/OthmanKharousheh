import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function CustomersLayout({ children }: { children: React.ReactNode }) {
  await requireModule("customers");
  return (
    <>
      <ModuleTop title="الزبائن" tabs={[{ href: "/customers", label: "قائمة الزبائن", exact: true }, { href: "/customers/balances", label: "الأرصدة والذمم" }]} />
      <div className="page">{children}</div>
    </>
  );
}
