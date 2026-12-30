import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function InsideLayout({ children }: { children: React.ReactNode }) {
  await requireModule("inv2");
  return (
    <>
      <ModuleTop title="مخزن الداخل" tabs={[
        { href: "/inside", label: "الوارد من المنجرة", exact: true },
        { href: "/inside/stock", label: "البضاعة بمخزن الداخل" },
        { href: "/inside/schedule", label: "مواعيد التسليم للزبائن" },
        { href: "/inside/deliver", label: "🏬 → 🏠 التوصيل للزبائن" },
        { href: "/inside/report", label: "📋 تقرير التوصيل" },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
