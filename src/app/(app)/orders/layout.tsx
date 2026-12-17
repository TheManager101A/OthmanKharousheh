import { ModuleTop } from "@/components/nav";
import { canEdit, requireModule } from "@/lib/auth";

export default async function OrdersLayout({ children }: { children: React.ReactNode }) {
  const me = await requireModule("orders");
  const tabs = [
    { href: "/orders", label: "سجل الطلبيات (إكسل)", exact: true },
    { href: "/orders/types", label: "حسب نوع الطلبية" },
    { href: "/orders/board", label: "لوحة المراحل" },
    { href: "/orders/fabric", label: "متابعة القماش" },
    { href: "/orders/workshops", label: "الورش (مهدي / أبو ناصر)" },
    ...(canEdit(me, "orders") ? [{ href: "/orders/new", label: "＋ طلبية جديدة" }] : []),
  ];
  return (<><ModuleTop title="الطلبيات ودورة الحياة" tabs={tabs} /><div className="page">{children}</div></>);
}
