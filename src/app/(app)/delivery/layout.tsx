import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function DeliveryLayout({ children }: { children: React.ReactNode }) {
  await requireModule("deliv");
  return (
    <>
      <ModuleTop title="التوصيل والأسطول" tabs={[{ href: "/delivery", label: "رحلات التوصيل", exact: true }, { href: "/delivery/vehicles", label: "المركبات" }]} />
      <div className="page">{children}</div>
    </>
  );
}
