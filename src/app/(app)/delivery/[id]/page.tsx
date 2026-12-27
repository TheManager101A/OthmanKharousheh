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
  const box: React.CSSProperties = { background: "#F6F1E9", borderRadius: 10, padding: 10 };
  return (
    <>
      <div className="acts noprint" style={{ marginBottom: 12 }}><PrintButton /><Link href={tr ? "/delivery" : "/delivery/customers"} className="btn">رجوع</Link></div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12, alignItems: "flex-start" }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b><div className="sub">{tr ? "نقل من المنجرة إلى مخزن الداخل" : "توصيل من مخزن الداخل إلى الزبائن"}</div></div>
          <div style={{ textAlign: "end" }}><b style={{ color: "#8A6528", fontSize: 19 }}>تيكت نقل</b><div className="num"><b>#{s.no}</b></div></div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, margin: "12px 0" }}>
          <div style={box}><div className="sub">{tr ? "السائق" : "صاحب سيارة النقل"}</div><b>{s.driver_name}</b></div>
          <div style={box}><div className="sub">رقمه</div><b className="num">{s.driver_phone ?? "—"}</b>{s.vehicle ? <div className="sub">{s.vehicle}</div> : null}</div>
          {tr ? <div style={box}><div className="sub">عدد الطلبيات</div><b className="num">{s.kh_shipment_orders.length}</b></div> : <div style={box}><div className="sub">موعد الطلوع</div><b className="num">{dtshow(s.depart_at)}</b></div>}
        </div>
        <table>
          <thead><tr><th>#</th><th>الطلبية</th><th>البيان</th><th>العميل</th>{tr ? null : <><th>الهاتف</th><th>العنوان والملاحظات</th></>}{tr ? null : <th>سعر النقلة</th>}<th>استلام ✓</th></tr></thead>
          <tbody>{s.kh_shipment_orders.map((x, i) => {
            const c = x.kh_orders?.kh_customers;
            return <tr key={x.order_id}><td>{i + 1}</td><td className="num"><b>{x.kh_orders?.code}</b></td><td>{x.kh_orders?.statement}</td><td>{x.kh_orders?.end_name ?? c?.name ?? x.kh_orders?.customer_name}</td>
              {tr ? null : <><td className="num">{x.kh_orders?.end_phone ?? c?.phone ?? ""}</td><td>{[x.kh_orders?.end_city ?? c?.city, x.kh_orders?.end_address].filter(Boolean).join(" · ")}{x.kh_orders?.end_location && /^https?:/.test(x.kh_orders.end_location) ? <a href={x.kh_orders.end_location} target="_blank" rel="noopener" className="noprint" style={{ color: "var(--br)", display: "block" }}>📍 الموقع</a> : null}{x.kh_orders?.delivery_notes ? <div style={{ fontWeight: 700 }}>🚚 {x.kh_orders.delivery_notes}</div> : null}</td></>}{tr ? null : <td className="num">{fmt(x.transport_price)} ₪</td>}<td><span style={{ display: "inline-block", width: 18, height: 18, border: "1.5px solid #2a1f17", borderRadius: 4 }} /></td></tr>;
          })}</tbody>
          <tfoot><tr style={{ fontWeight: 700 }}>{tr ? <><td colSpan={4}>تكلفة النقلة كاملة</td><td className="num">{fmt(Number((s as { total_cost?: number }).total_cost ?? 0) + s.kh_shipment_orders.reduce((a, x) => a + Number(x.transport_price), 0))} ₪</td></> : <><td colSpan={6}>مجموع النقل</td><td className="num">{fmt(s.kh_shipment_orders.reduce((a, x) => a + Number(x.transport_price), 0))} ₪</td><td></td></>}</tr></tfoot>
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
