import { filterShips, orderMatch, withOrders } from "@/lib/ships";
import { ono } from "@/lib/format";
import { OrderSearch } from "@/components/order-search";
import { ShipmentForm } from "@/components/shipment-form";
import { SHIP_SELECT, ShipmentsList, type Ship } from "@/components/shipments-list";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { LOCATIONS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Transfers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const me = await requireModule("deliv");
  const canMove = canEdit(me, "deliv") || canEdit(me, "inv");
  const sb = await db();
  const [{ data: ships }, { data: ready }] = await Promise.all([
    sb.from("kh_shipments").select(SHIP_SELECT).eq("kind", "transfer").order("created_at", { ascending: false }).limit(60),
    sb.from("kh_orders_v").select("*").eq("mfg_ready", "yes").gte("progress", 100).in("location", ["factory", "company_wh"]).eq("cancelled", false).order("due_date", { ascending: true, nullsFirst: false }),
  ]);
  const list = filterShips(await withOrders((ships ?? []) as unknown as Ship[]), q);
  const busy = new Set(list.filter((s) => s.status === "plan").flatMap((s) => s.kh_shipment_orders.map((x) => x.order_id)));
  const avail = ((ready ?? []) as OrderRow[]).filter((o) => !busy.has(o.id) && orderMatch(o, q));
  return (
    <>
      <PageHead title="النقل من المنجرة لمخزن الداخل" sub="الطلبية الجاهزة بتتحوّل للنقل: اختر الطلبيات وسعر النقلة لكل وحدة، واكتب صاحب سيارة النقل ورقمه وموعد الطلوع، واطبع التيكت. لما تطلع اكبس «طلعت»، ومخزن الداخل بيأكد الاستلام." />
      <OrderSearch q={q} />
      {canMove ? (
        <details className="card" open={avail.length > 0}><summary style={{ cursor: "pointer", fontWeight: 700 }}>🚚 الطلبيات الجاهزة للنقل ({avail.length}) — اختارها واعمل نقلة لمخزن الداخل</summary>
          <ShipmentForm kind="transfer" orders={avail.map((o) => ({ id: o.id, code: ono(o), statement: o.statement, cust_name: o.cust_name, city: o.cust_city, due: o.due_date, appt: o.delivery_appt, where: LOCATIONS[o.location]?.label ?? "" }))} />
        </details>
      ) : null}
      <ShipmentsList ships={list} canMove={canMove} canReceive={canEdit(me, "inv2")} />
    </>
  );
}
