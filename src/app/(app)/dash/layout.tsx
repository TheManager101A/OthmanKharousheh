import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";
import { dashOrders } from "@/lib/dash";
import { fmt } from "@/lib/format";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  await requireModule("dash");
  const d = await dashOrders();
  const rec = d.receivables.reduce((a, o) => a + Number(o.remaining), 0);
  const sales = d.soldMonth.reduce((a, o) => a + Number(o.sale_price), 0);
  return (
    <>
      <ModuleTop title="لوحة القيادة" tabs={[
        { href: "/dash", label: `الطلبيات النشطة · ${d.active.length}`, exact: true },
        { href: "/dash/late", label: `المتأخرة · ${d.late.length}` },
        { href: "/dash/approvals", label: `✅ بانتظار موافقتك · ${d.pending.length}` },
        { href: "/dash/remind", label: `🔔 قرّب موعدها · ${d.remind.length}` },
        { href: "/dash/hold", label: `⏸ الواقفة · ${d.hold.length}` },
        { href: "/dash/notes", label: `🎧 ملاحظات الدعم · ${d.notes.length}` },
        { href: "/dash/production", label: `قيد التصنيع · ${d.production.length}` },
        { href: "/dash/ready", label: `جاهزة للتسليم · ${d.ready.length}` },
        { href: "/dash/receivables", label: `ذمم بانتظار التحصيل · ${fmt(rec)} ₪` },
        { href: "/dash/sales", label: `مبيعات الشهر · ${fmt(sales)} ₪` },
      ]} />
      <div className="page">{children}</div>
    </>
  );
}
