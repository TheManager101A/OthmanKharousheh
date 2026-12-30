import { filterShips, withOrders } from "@/lib/ships";
import { OrderSearch } from "@/components/order-search";
import { SHIP_SELECT, ShipmentsList, type Ship } from "@/components/shipments-list";
import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { Kpi, PageHead, Tag } from "@/components/ui";
import { returnArrived } from "@/app/(app)/delivery/actions";
import { dtshow, ono } from "@/lib/format";
import { canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";

export default async function InsideIncoming({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const me = await requireModule("inv2");
  const sb = await db();
  const { data } = await sb.from("kh_shipments").select(SHIP_SELECT).eq("kind", "transfer").in("status", ["plan", "road"]).order("depart_at", { ascending: true, nullsFirst: false });
  const ships = filterShips(await withOrders((data ?? []) as unknown as Ship[]), q);
  const road = ships.filter((s) => s.status === "road");
  // مرتجعات لازم ترجع للمنجرة
  const { data: rets } = await sb.from("kh_order_returns").select("order_id, reason, reason_text, details, created_at, created_by_name").eq("dest", "factory").is("arrived_factory_at", null).order("created_at");
  const rids = (rets ?? []).map((x) => x.order_id);
  const { data: rord } = rids.length ? await sb.from("kh_orders_v").select("id, code, dealer_ref, statement, cust_name").in("id", rids) : { data: [] };
  const om = new Map((rord ?? []).map((o) => [o.id, o]));
  const canArr = canEdit(me, "inv2") || me.role === "gm";
  return (
    <>
      <PageHead title="الوارد من المنجرة" sub="النقلات اللي طلعت من المنجرة لمخزن الداخل. لما توصل السيارة، تأكد من الطلبيات واكبس «تم الاستلام بمخزن الداخل»." />
      <div className="kpis">
        <Kpi label="نقلات بالطريق" value={road.length} alert={road.length > 0} />
        <Kpi label="طلبيات بالطريق" value={road.reduce((a, s) => a + s.kh_shipment_orders.length, 0)} />
        <Kpi label="نقلات مخططة لم تطلع" value={ships.length - road.length} />
      </div>
      {rets?.length ? (
        <div className="card">
          <div className="hd"><h2>↩ مرتجعات لازم ترجع للمنجرة ({rets.length})</h2><span className="sub">لما توصل المنجرة اكبس «وصلت المنجرة» — بترجع مش جاهزة وبتمشي من جديد بالسلال</span></div>
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الوسيط</th><th>السبب</th><th>التفاصيل</th><th>تاريخ الإرجاع</th>{canArr ? <th></th> : null}</tr></thead>
            <tbody>{rets.map((x) => { const o = om.get(x.order_id); return (
              <tr key={x.order_id}>
                <td><Link href={`/orders/${x.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link></td>
                <td>{o?.statement ?? "—"}</td><td>{o?.cust_name ?? "—"}</td>
                <td><Tag tone="er">{x.reason === "defect" ? "عيب مصنعي" : x.reason === "not_received" ? "الزبون ما استلمها" : x.reason_text || "سبب آخر"}</Tag></td>
                <td className="wrap">{x.details ?? "—"}</td>
                <td className="num">{dtshow(x.created_at)}{x.created_by_name ? <div className="sub">{x.created_by_name}</div> : null}</td>
                {canArr ? <td><form action={returnArrived}><input type="hidden" name="id" value={x.order_id} /><ConfirmButton className="btn sm pri" message="الطلبية وصلت المنجرة؟ رح ترجع مش جاهزة خشب/قماش/تصنيع وبتمشي من جديد.">🏭 وصلت المنجرة</ConfirmButton></form></td> : null}
              </tr>); })}</tbody>
          </table></div>
        </div>
      ) : null}
      <OrderSearch q={q} />
      <ShipmentsList ships={ships} canMove={false} canReceive={canEdit(me, "inv2")} />
    </>
  );
}
