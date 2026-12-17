import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function SupportLayout({ children }: { children: React.ReactNode }) {
  await requireModule("support");
  return (
    <>
      <ModuleTop title="الدعم الفني والكفالة" tabs={[{ href: "/support", label: "طلبيات الدعم الفني" }]} />
      <div className="page">{children}</div>
    </>
  );
}
