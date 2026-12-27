import { OrderCenter } from "@/components/order-center";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dashOrders, fabricStates, toCenter } from "@/lib/dash";
import { addDays, today } from "@/lib/format";

/** تذكير صاحب العمل: موعد التسليم خلال 15 يوم والطلبية لسا ما بلّشت بالتصنيع. */
export default async function Page() {
  const me = await requireModule("dash");
  const d = await dashOrders();
  const t = today();
  const last = new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0)).getUTCDate();
  return (
    <>
      <PageHead title="🔔 طلبيات قرّب موعد تسليمها" sub="موعد تسليمها خلال 15 يوم ولسا ما بلّش العمل فيها (جديدة أو بانتظار القماش). باشر فيها قبل ما تتأخر." />
      <OrderCenter rows={toCenter(d.remind, await fabricStates(d.remind.map((o) => o.id)))} today={t} weekEnd={addDays(t, 7)} monthEnd={`${t.slice(0, 7)}-${last}`} canEdit={canEdit(me, "orders")} />
    </>
  );
}
