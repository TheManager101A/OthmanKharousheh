import { filterShips, orderMatch, withOrders } from "@/lib/ships";
import { ono } from "@/lib/format";
import { OrderSearch } from "@/components/order-search";
import { ShipmentForm } from "@/components/shipment-form";
import { SHIP_SELECT, ShipmentsList, type Ship } from "@/components/shipments-list";
import { PageHead, SubNav } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { LOCATIONS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Transfers({ searchParams }: { searchParams: Promise<{ q?: string; st?: string }> }) {
  const { q, st: stp } = await searchParams;
  const st = stp === "out" ? "out" : "wait";
  const me = await requireModule("deliv");
  const canMove = canEdit(me, "deliv") || canEdit(me, "inv");
  const sb = await db();
  const [{ data: ships }, { data: ready }] = await Promise.all([
    sb.from("kh_shipments").select(SHIP_SELECT).eq("kind", "transfer").order("created_at", { ascending: false }).limit(60),
    sb.from("kh_orders_v").select("*").eq("mfg_ready", "yes").gte("progress", 100).in("location", ["factory", "company_wh"]).eq("cancelled", false).order("due_date", { ascending: true, nullsFirst: false }),
  ]);
  const allShips = await withOrders((ships ?? []) as unknown as Ship[]);
  const busy = new Set(allShips.filter((s) => s.status === "plan").flatMap((s) => s.kh_shipment_orders.map((x) => x.order_id)));
  const found = filterShips(allShips, q);
  const waiting = found.filter((s) => s.status === "plan"), out = found.filter((s) => s.status !== "plan");
  const list = st === "out" ? out : waiting;
  const qs = q ? `&q=${encodeURIComponent(q)}` : "";
  const avail = ((ready ?? []) as OrderRow[]).filter((o) => !busy.has(o.id) && orderMatch(o, q));
  return (
    <>
      <PageHead title="النقل من المنجرة لمخزن الداخل" sub="الطلبية الجاهزة بتتحوّل للنقل: اختر الطلبيات واكتب السائقين وتكلفة النقلة واطبع التيكت. بتقدر تعدّل النقلة من «✎ تعديل». لما تطلع اكبس «طلعت»، ومخزن الداخل بيأكد الاستلام." />
      <OrderSearch q={q} hidden={{ st }} placeholder="ابحث برقم الطلبية لتعرف إذا طلعت أو لسا…" />
      {canMove ? (
        <details className="card" open={avail.length > 0}><summary style={{ cursor: "pointer", fontWeight: 700 }}>🚚 الطلبيات الجاهزة للنقل ({avail.length}) — اختارها واعمل نقلة لمخزن الداخل</summary>
          <ShipmentForm kind="transfer" orders={avail.map((o) => ({ id: o.id, code: ono(o), statement: o.statement, cust_name: o.cust_name, city: o.cust_city, due: o.due_date, appt: o.delivery_appt, where: LOCATIONS[o.location]?.label ?? "" }))} />
        </details>
      ) : null}
      <SubNav items={[
        { href: `?st=wait${qs}`, label: `⏳ لسا ما طلعت (${waiting.length})`, on: st === "wait" },
        { href: `?st=out${qs}`, label: `🚚 طلعت (${out.length})`, on: st === "out" },
      ]} />
      {q && !found.length ? <div className="empty">ما في نقلة فيها هالطلبية</div> : null}
      <ShipmentsList ships={list} canMove={canMove} canReceive={canEdit(me, "inv2")} />
    </>
  );
}
