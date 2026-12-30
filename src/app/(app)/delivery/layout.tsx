import { ModuleTop } from "@/components/nav";
import { requireAnyModule } from "@/lib/auth";

export default async function DeliveryLayout({ children }: { children: React.ReactNode }) {
  await requireAnyModule("deliv", "inv2");
  return (
    <>
      <ModuleTop title="التوصيل" tabs={[
        { href: "/delivery", label: "🏭 → 🏬 النقل من المنجرة لمخزن الداخل", exact: true },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
