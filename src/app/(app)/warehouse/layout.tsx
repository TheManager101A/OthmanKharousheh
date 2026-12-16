import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function WarehouseLayout({ children }: { children: React.ReactNode }) {
  await requireModule("inv");
  return (
    <>
      <ModuleTop title="المخازن" tabs={[
        { href: "/warehouse", label: "الوارد من المنجرة", exact: true },
        { href: "/warehouse/stock", label: "البضاعة في المخزن" },
        { href: "/warehouse/outgoing", label: "الصادر حسب المواعيد" },
        { href: "/warehouse/materials", label: "المواد الخام والحركات" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
