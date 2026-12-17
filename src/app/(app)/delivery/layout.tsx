import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function DeliveryLayout({ children }: { children: React.ReactNode }) {
  await requireModule("deliv");
  return (
    <>
      <ModuleTop title="التوصيل" tabs={[
        { href: "/delivery", label: "🏭 → 🏬 النقل من المنجرة لمخزن الداخل", exact: true },
        { href: "/delivery/customers", label: "🏬 → 🏠 التوصيل من مخزن الداخل للزبائن" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
