import Link from "next/link";
import { notFound } from "next/navigation";
import { ShipmentForm } from "@/components/shipment-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireAnyModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { ono } from "@/lib/format";
import { LOCATIONS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

/** تعديل نقلة: قبل الطلوع كل شي، وبعد الطلوع السائقين والتكلفة والملاحظات. */
export default async function EditShipment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireAnyModule("deliv", "inv2");
  const sb = await db();
  const { data: sh } = await sb.from("kh_shipments").select("id, no, kind, status, to_inside, note, kh_shipment_drivers(name, phone, cost, sort), kh_shipment_orders(order_id)").eq("id", id).maybeSingle();
  if (!sh) notFound();
  const kind = sh.kind === "delivery" ? "delivery" : "transfer";
  const back = kind === "transfer" ? "/delivery" : "/inside/deliver";
  if (!(canEdit(me, "deliv") || canEdit(me, "inv") || canEdit(me, "inv2")) || sh.status === "received") {
    return <><PageHead title={`نقلة #${sh.no}`} /><div className="empty">{sh.status === "received" ? "النقلة استلمت — ما بتتعدّل" : "لا تملك صلاحية التعديل"} · <Link href={back}>رجوع</Link></div></>;
  }
  const mine = ((sh.kh_shipment_orders ?? []) as { order_id: string }[]).map((x) => x.order_id);
  // الطلبيات المتاحة: اللي بالنقلة + الجاهزة اللي مش بنقلة ثانية لسا ما طلعت
  const [{ data: cur }, { data: avail }, { data: busy }] = await Promise.all([
    sb.from("kh_orders_v").select("*").in("id", mine.length ? mine : ["00000000-0000-0000-0000-000000000000"]),
    sh.status === "plan"
      ? (kind === "transfer"
        ? sb.from("kh_orders_v").select("*").eq("mfg_ready", "yes").gte("progress", 100).in("location", ["factory", "company_wh"]).eq("cancelled", false)
        : sb.from("kh_orders_v").select("*").eq("location", "inside_wh").eq("cancelled", false))
      : Promise.resolve({ data: [] }),
    sb.from("kh_shipment_orders").select("order_id, kh_shipments!inner(status)").eq("kh_shipments.status", "plan").neq("shipment_id", id),
  ]);
  const taken = new Set(((busy ?? []) as { order_id: string }[]).map((x) => x.order_id));
  const seen = new Set<string>();
  const rows = [...((cur ?? []) as OrderRow[]), ...((avail ?? []) as OrderRow[]).filter((o) => !taken.has(o.id))].filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)));
  const drivers = ((sh.kh_shipment_drivers ?? []) as { name: string; phone: string | null; cost: number; sort: number }[]).sort((a, b) => a.sort - b.sort).map((d) => ({ name: d.name, phone: d.phone ?? "", cost: String(d.cost ?? "") }));
  return (
    <>
      <PageHead title={`تعديل النقلة #${sh.no}`} sub={sh.status === "plan" ? "عدّل الطلبيات والوجهة والسائقين والتكلفة. الطلبية اللي بتشيلها من النقلة بترجع لقائمة الجاهزة." : "النقلة طلعت: بتقدر تعدّل السائقين والتكلفة والملاحظات بس."}>
        <Link href={back} className="btn">رجوع</Link>
      </PageHead>
      <div className="card">
        <ShipmentForm kind={kind} init={{ id: sh.id, status: sh.status, to_inside: sh.to_inside !== false, note: sh.note, drivers, orders: mine }}
          orders={rows.map((o) => ({ id: o.id, code: ono(o), statement: o.statement, cust_name: o.cust_name, city: o.cust_city, due: o.due_date, appt: o.delivery_appt, where: LOCATIONS[o.location]?.label ?? "" }))} />
      </div>
    </>
  );
}
