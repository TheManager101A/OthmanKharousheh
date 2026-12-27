import { withOrders } from "@/lib/ships";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { SHIP_SELECT, type Ship } from "@/components/shipments-list";
import { requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { dtshow, fmt } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** Printable transport ticket: owner of the vehicle, phone, departure time, orders, and receipt signature. */
export default async function ShipTicket({ params }: { params: Promise<{ id: string }> }) {
  await requireModule("deliv");
  const { id } = await params;
  const sb = await db();
  const [{ data }, co] = await Promise.all([sb.from("kh_shipments").select(SHIP_SELECT).eq("id", id).maybeSingle(), company()]);
  if (!data) notFound();
  const [s] = await withOrders([data as unknown as Ship]);
  const tr = s.kind === "transfer";
  const drv = [...(s.kh_shipment_drivers ?? [])].sort((a, b) => a.sort - b.sort);
  // عدد القطع: كمية الطلبية الأساسية + كمية كل خيار إضافي
  const oids = s.kh_shipment_orders.map((x) => x.order_id);
  const [{ data: qv }, { data: its }] = oids.length ? await Promise.all([
    sb.from("kh_orders_v").select("id, qty").in("id", oids),
    sb.from("kh_order_items").select("order_id, name, qty").eq("kind", "item").in("order_id", oids).order("sort"),
  ]) : [{ data: [] }, { data: [] }];
  const pieces = new Map(oids.map((id) => {
    const main = Number((qv ?? []).find((o) => o.id === id)?.qty ?? 1) || 1;
    const extra = (its ?? []).filter((x) => x.order_id === id);
    return [id, { main, extra, total: main + extra.reduce((a, x) => a + Number(x.qty || 0), 0) }];
  }));
  const totalPieces = [...pieces.values()].reduce((a, p) => a + p.total, 0);
  const nf = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US");
  const per = s.kh_shipment_orders.some((x) => Number(x.transport_price) > 0);
  const totalCost = Number((s as { total_cost?: number }).total_cost ?? 0) + s.kh_shipment_orders.reduce((a, x) => a + Number(x.transport_price), 0);
  const box: React.CSSProperties = { background: "#F6F1E9", borderRadius: 10, padding: 10 };
  return (
    <>
      <div className="acts noprint" style={{ marginBottom: 12 }}><PrintButton /><Link href={tr ? "/delivery" : "/delivery/customers"} className="btn">رجوع</Link></div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12, alignItems: "flex-start" }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b><div className="sub">{tr ? ((s as { to_inside?: boolean }).to_inside === false ? "نقل من المنجرة مباشرة للزبون" : "نقل من المنجرة إلى مخزن الداخل") : "توصيل من مخزن الداخل إلى الزبائن"}</div></div>
          <div style={{ textAlign: "end" }}><b style={{ color: "#8A6528", fontSize: 19 }}>تيكت نقل</b><div className="num"><b>#{s.no}</b></div></div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, margin: "12px 0" }}>
          <div style={box}><div className="sub">السائقين</div>{drv.length ? drv.map((d, i) => <div key={i}><b>{d.name}</b>{d.phone ? <span className="num"> · {d.phone}</span> : null}</div>) : <b>{s.driver_name}</b>}</div>
          {tr ? <div style={box}><div className="sub">الوجهة</div><b>{(s as { to_inside?: boolean }).to_inside === false ? "مباشرة للزبون" : "مخزن الداخل"}</b></div> : <div style={box}><div className="sub">ملاحظات</div><b>{s.note ?? "—"}</b></div>}
          <div style={box}><div className="sub">عدد الطلبيات / القطع</div><b className="num">{s.kh_shipment_orders.length} طلبية · {nf(totalPieces)} قطعة</b></div>
        </div>
        <table>
          <thead><tr><th>#</th><th>الطلبية</th><th>البيان</th><th>عدد القطع</th><th>العميل</th>{tr ? null : <><th>الهاتف</th><th>العنوان والملاحظات</th></>}{per ? <th>سعر النقلة</th> : null}<th>استلام ✓</th></tr></thead>
          <tbody>{s.kh_shipment_orders.map((x, i) => {
            const c = x.kh_orders?.kh_customers;
            return <tr key={x.order_id}><td>{i + 1}</td><td className="num"><b>{x.kh_orders?.code}</b></td><td>{x.kh_orders?.statement}{pieces.get(x.order_id)?.extra.length ? <div className="sub">+ {pieces.get(x.order_id)!.extra.map((e) => `${e.name}${Number(e.qty) !== 1 ? ` ×${nf(Number(e.qty))}` : ""}`).join("، ")}</div> : null}</td><td className="num" style={{ textAlign: "center" }}><b style={{ fontSize: 15 }}>{nf(pieces.get(x.order_id)?.total ?? 1)}</b></td><td>{x.kh_orders?.end_name ?? c?.name ?? x.kh_orders?.customer_name}</td>
              {tr ? null : <><td className="num">{x.kh_orders?.end_phone ?? c?.phone ?? ""}</td><td>{[x.kh_orders?.end_city ?? c?.city, x.kh_orders?.end_address].filter(Boolean).join(" · ")}{x.kh_orders?.end_location && /^https?:/.test(x.kh_orders.end_location) ? <a href={x.kh_orders.end_location} target="_blank" rel="noopener" className="noprint" style={{ color: "var(--br)", display: "block" }}>📍 الموقع</a> : null}{x.kh_orders?.delivery_notes ? <div style={{ fontWeight: 700 }}>🚚 {x.kh_orders.delivery_notes}</div> : null}</td></>}{per ? <td className="num">{fmt(x.transport_price)} ₪</td> : null}<td><span style={{ display: "inline-block", width: 18, height: 18, border: "1.5px solid #2a1f17", borderRadius: 4 }} /></td></tr>;
          })}</tbody>
          <tfoot><tr style={{ fontWeight: 700, fontSize: 15 }}><td colSpan={3}>مجموع القطع</td><td className="num" style={{ textAlign: "center" }}>{nf(totalPieces)}</td><td colSpan={(tr ? 1 : 3) + (per ? 1 : 0) + 1}></td></tr>
            {drv.map((d, i) => <tr key={i}><td colSpan={(tr ? 5 : 7) + (per ? 1 : 0) - 1}>تكلفة نقل السائق {d.name}</td><td className="num">{fmt(d.cost)} ₪</td><td></td></tr>)}
            <tr style={{ fontWeight: 700 }}><td colSpan={(tr ? 5 : 7) + (per ? 1 : 0) - 1}>مجموع تكلفة النقل</td><td className="num">{fmt(totalCost)} ₪</td><td></td></tr></tfoot>
        </table>
        <div style={{ ...box, marginTop: 12 }}>
          {tr ? "هل تم الاستلام من قبل مخزن الداخل؟" : "هل تم التسليم للزبون؟"} &nbsp; ☐ نعم &nbsp; ☐ لا &nbsp;&nbsp; {s.status === "received" ? <b>✓ تم — {s.received_by} {dtshow(s.received_at)}</b> : null}
        </div>
        {s.note ? <div style={{ marginTop: 10 }}><span className="sub">ملاحظة: </span>{s.note}</div> : null}
        <div className="rowb" style={{ marginTop: 40 }}><span>توقيع صاحب السيارة: ____________</span><span>{tr ? "توقيع مستلم مخزن الداخل" : "توقيع الزبون"}: ____________</span></div>
      </div>
    </>
  );
}
