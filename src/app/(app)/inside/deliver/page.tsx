import { filterShips, orderMatch, withOrders } from "@/lib/ships";
import { ono } from "@/lib/format";
import { OrderSearch } from "@/components/order-search";
import { ShipmentForm } from "@/components/shipment-form";
import { SHIP_SELECT, ShipmentsList, type Ship } from "@/components/shipments-list";
import { PageHead, SubNav } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export default async function Deliveries({ searchParams }: { searchParams: Promise<{ q?: string; st?: string }> }) {
  const { q, st: stp } = await searchParams;
  const st = stp === "out" ? "out" : "wait";
  const me = await requireModule("inv2");
  const can = canEdit(me, "deliv") || canEdit(me, "inv2");
  const sb = await db();
  const [{ data: ships }, { data: stock }, { data: toFactory }] = await Promise.all([
    sb.from("kh_shipments").select(SHIP_SELECT).eq("kind", "delivery").order("created_at", { ascending: false }).limit(60),
    sb.from("kh_orders_v").select("*").eq("location", "inside_wh").eq("cancelled", false).order("delivery_appt", { ascending: true, nullsFirst: false }),
    sb.from("kh_order_returns").select("order_id").eq("dest", "factory").is("arrived_factory_at", null),
  ]);
  const backToFactory = new Set((toFactory ?? []).map((x) => x.order_id)); // مرتجعات رايحة للمنجرة: ما بتنعرض للتوصيل
  const allShips = await withOrders((ships ?? []) as unknown as Ship[]);
  const busy = new Set(allShips.filter((s) => s.status === "plan").flatMap((s) => s.kh_shipment_orders.map((x) => x.order_id)));
  const found = filterShips(allShips, q);
  const waiting = found.filter((s) => s.status === "plan"), out = found.filter((s) => s.status !== "plan");
  const list = st === "out" ? out : waiting;
  const qs = q ? `&q=${encodeURIComponent(q)}` : "";
  const avail = ((stock ?? []) as OrderRow[]).filter((o) => !busy.has(o.id) && !backToFactory.has(o.id) && orderMatch(o, q));
  return (
    <>
      <PageHead title="التوصيل من مخزن الداخل للزبائن" sub="نفس المبدأ: اختر طلبيات مخزن الداخل، اكتب صاحب السيارة وموعد الطلوع، واطبع التيكت. لما توصل اكبس «تم التسليم للزبون» — بيتسجّل تاريخ التسليم وبتبلش الكفالة (سنة)." />
      <OrderSearch q={q} hidden={{ st }} placeholder="ابحث برقم الطلبية لتعرف إذا طلعت أو لسا…" />
      {can ? (
        <details className="card" open={avail.length > 0}><summary style={{ cursor: "pointer", fontWeight: 700 }}>＋ توصيل جديد للزبائن ({avail.length} طلبية بمخزن الداخل)</summary>
          <ShipmentForm kind="delivery" orders={avail.map((o) => ({ id: o.id, code: ono(o), statement: o.statement, cust_name: o.ship_name, city: o.ship_city, due: o.due_date, appt: o.delivery_appt, where: "" }))} />
        </details>
      ) : null}
      <SubNav items={[
        { href: `?st=wait${qs}`, label: `⏳ لسا ما طلعت (${waiting.length})`, on: st === "wait" },
        { href: `?st=out${qs}`, label: `🚚 طلعت (${out.length})`, on: st === "out" },
      ]} />
      {q && !found.length ? <div className="empty">ما في نقلة فيها هالطلبية</div> : null}
      <ShipmentsList ships={list} canMove={can} canReceive={can} canReturn={canEdit(me, "inv2") || me.role === "gm"} />
    </>
  );
}
