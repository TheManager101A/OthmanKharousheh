import { redirect } from "next/navigation";
import { ModuleTop } from "@/components/nav";
import { canView, getMe, landing } from "@/lib/auth";

/** المنجرة ومخزنها قسم واحد: الإنتاج + البضاعة الجاهزة + المواد الخام. */
export default async function ProductionLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/login");
  const prod = canView(me, "prod"), inv = canView(me, "inv");
  if (!prod && !inv) redirect(landing(me));
  const tabs = [
    ...(prod ? [{ href: "/production", label: "نقاط العمل (الأقسام)", exact: true }, { href: "/production/tasks", label: "المهام اليومية" }] : []),
    ...(inv ? [{ href: "/production/stock", label: "البضاعة الجاهزة" }, { href: "/production/materials", label: "المواد الخام والحركات" }] : []),
  ];
  return (
    <>
      <ModuleTop title="المنجرة والإنتاج" tabs={tabs} />
      <div className="page">{children}</div>
    </>
  );
}
