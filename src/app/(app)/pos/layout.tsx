import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function PosLayout({ children }: { children: React.ReactNode }) {
  await requireModule("pos");
  return (
    <>
      <ModuleTop title="المبيعات ونقطة البيع" tabs={[
        { href: "/pos", label: "نقطة البيع", exact: true },
        { href: "/pos/sales", label: "فواتير البيع" },
        { href: "/pos/products", label: "المنتجات الجاهزة" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
