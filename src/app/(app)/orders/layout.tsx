import { ModuleTop } from "@/components/nav";
import { canEdit, isWh, requireModule } from "@/lib/auth";

export default async function OrdersLayout({ children }: { children: React.ReactNode }) {
  const me = await requireModule("orders");
  const tabs = isWh(me) ? [{ href: "/orders", label: "الطلبيات", exact: true }] : [
    { href: "/orders", label: "سجل الطلبيات", exact: true },
    { href: "/orders/board", label: "لوحة المراحل" },
    { href: "/orders/fabric", label: "🧵 طلبيات القماش" },
    { href: "/orders/carpenter", label: "🪚 طلبيات النجار" },
    { href: "/orders/cutter", label: "✂️ طلبيات القصيص" },
    ...(canEdit(me, "orders") ? [{ href: "/orders/new", label: "＋ طلبية جديدة" }] : []),
  ];
  return (<><ModuleTop title="الطلبيات ودورة الحياة" tabs={tabs} /><div className="page">{children}</div></>);
}
