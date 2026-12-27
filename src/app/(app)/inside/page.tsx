import { filterShips, withOrders } from "@/lib/ships";
import { OrderSearch } from "@/components/order-search";
import { SHIP_SELECT, ShipmentsList, type Ship } from "@/components/shipments-list";
import { Kpi, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";

export default async function InsideIncoming({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const me = await requireModule("inv2");
  const sb = await db();
  const { data } = await sb.from("kh_shipments").select(SHIP_SELECT).eq("kind", "transfer").in("status", ["plan", "road"]).order("depart_at", { ascending: true, nullsFirst: false });
  const ships = filterShips(await withOrders((data ?? []) as unknown as Ship[]), q);
  const road = ships.filter((s) => s.status === "road");
  return (
    <>
      <PageHead title="الوارد من المنجرة" sub="النقلات اللي طلعت من المنجرة لمخزن الداخل. لما توصل السيارة، تأكد من الطلبيات واكبس «تم الاستلام بمخزن الداخل»." />
      <div className="kpis">
        <Kpi label="نقلات بالطريق" value={road.length} alert={road.length > 0} />
        <Kpi label="طلبيات بالطريق" value={road.reduce((a, s) => a + s.kh_shipment_orders.length, 0)} />
        <Kpi label="نقلات مخططة لم تطلع" value={ships.length - road.length} />
      </div>
      <OrderSearch q={q} />
      <ShipmentsList ships={ships} canMove={false} canReceive={canEdit(me, "inv2")} />
    </>
  );
}
