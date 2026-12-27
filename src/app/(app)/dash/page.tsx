import Link from "next/link";
import { OrderCenter } from "@/components/order-center";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dashOrders, fabricStates, toCenter } from "@/lib/dash";
import { addDays, today } from "@/lib/format";

export default async function Dashboard() {
  const me = await requireModule("dash");
  const d = await dashOrders();
  const fab = await fabricStates(d.active.map((o) => o.id));
  const t = today();
  const last = new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0)).getUTCDate();
  return (
    <>
      <PageHead title="الطلبيات النشطة" sub="كل الطلبيات اللي لسا ما انباعت. اضغط على التبويبات فوق لعرض المتأخرة، قيد التصنيع، الجاهزة، الذمم، ومبيعات الشهر.">
        {canEdit(me, "orders") ? <Link href="/orders/new" className="btn pri">＋ طلبية جديدة</Link> : null}
      </PageHead>
      <OrderCenter rows={toCenter(d.active, fab)} today={t} weekEnd={addDays(t, 7)} monthEnd={`${t.slice(0, 7)}-${last}`} canEdit={canEdit(me, "orders")} />
    </>
  );
}
