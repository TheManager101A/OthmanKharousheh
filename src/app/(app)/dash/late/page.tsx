import Link from "next/link";
import { OrderCenter } from "@/components/order-center";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dashOrders, fabricStates, toCenter } from "@/lib/dash";
import { addDays, today } from "@/lib/format";

export default async function Page() {
  const me = await requireModule("dash");
  const d = await dashOrders();
  const t = today();
  const last = new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0)).getUTCDate();
  return (
    <>
      <PageHead title="الطلبيات المتأخرة" sub="طلبيات تجاوزت موعد التسليم ولسا ما تحمّلت. حدد أكثر من طلبية لنقلها أو تأجيلها دفعة وحدة.">
        {canEdit(me, "orders") ? <Link href="/orders/new" className="btn pri">＋ طلبية جديدة</Link> : null}
      </PageHead>
      <OrderCenter rows={toCenter(d.late, await fabricStates(d.late.map((o) => o.id)))} today={t} weekEnd={addDays(t, 7)} monthEnd={`${t.slice(0, 7)}-${last}`} canEdit={canEdit(me, "orders")} />
    </>
  );
}
