import Link from "next/link";
import { ReturnOrder } from "@/components/return-order";
import { DeliveredBtn } from "@/components/delivered-btn";
import { ConfirmButton } from "@/components/forms";
import { Empty, Money, Tag } from "@/components/ui";
import { dtshow, ono } from "@/lib/format";
import { deleteShipment, shipStatus } from "@/app/(app)/delivery/actions";

export type Ship = {
  id: string; no: number; kind: string; total_cost?: number; kh_shipment_drivers?: { name: string; phone: string | null; cost: number; sort: number }[]; to_inside?: boolean; driver2_name?: string | null; driver_name: string; driver_phone: string | null; vehicle: string | null; depart_at: string | null;
  status: string; received_at: string | null; received_by: string | null; note: string | null;
  kh_shipment_orders: { order_id: string; transport_price: number; returned_at?: string | null; kh_orders: { code: string | null; dealer_ref?: string | null; statement: string | null; location?: string; customer_name: string | null; end_name: string | null; end_phone: string | null; end_city: string | null; end_address: string | null; end_location: string | null; delivery_notes?: string | null; kh_customers: { name: string; phone: string | null; city: string | null } | null } | null }[];
};
export const SHIP_SELECT = "*, kh_shipment_orders(order_id, transport_price, returned_at), kh_shipment_drivers(name, phone, cost, sort)";

const ST: Record<string, Record<string, [string, string]>> = {
  transfer: { plan: ["مخططة", "wn"], road: ["طلعت — بالطريق لمخزن الداخل", "in"], received: ["استلمها مخزن الداخل", "ok"] },
  delivery: { plan: ["مخططة", "wn"], road: ["طلعت للزبون", "in"], received: ["تم التسليم للزبون", "ok"] },
};

/** Shipments with their orders, status buttons and a printable ticket. */
export function ShipmentsList({ ships, canMove, canReceive, canReturn = false, canDeliver = false, coords = {} }: { ships: Ship[]; canMove: boolean; canReceive: boolean; canReturn?: boolean; canDeliver?: boolean; coords?: Record<string, string> }) {
  if (!ships.length) return <Empty>لا نقلات</Empty>;
  return (
    <>{ships.map((s) => {
      const st = ST[s.kind][s.status];
      const tr = s.kind === "transfer";
      const drv = [...(s.kh_shipment_drivers ?? [])].sort((a, b) => a.sort - b.sort);
      // نقلات قديمة كان إلها سعر لكل طلبية (مقاصة) — بنضل نعرضه إلها
      const per = s.kh_shipment_orders.some((x) => Number(x.transport_price) > 0);
      const total = Number(s.total_cost ?? 0) + s.kh_shipment_orders.reduce((a, x) => a + Number(x.transport_price), 0);
      return (
        <div key={s.id} className="card">
          <div className="hd">
            <h2>نقلة #{s.no} · {drv.length ? drv.map((d) => d.name).join(" و") : s.driver_name}{tr && s.to_inside === false ? <> <Tag tone="wn">مباشرة للزبون</Tag></> : null}</h2>
            <span className="acts">
              <Tag tone={st[1]}>{st[0]}</Tag>
              <Link href={`/delivery/${s.id}`} className="btn sm">🖨 التيكت</Link>
              {canMove && s.status !== "received" ? <Link href={`/delivery/${s.id}/edit`} className="btn sm">✎ تعديل</Link> : null}
              {canMove && s.status === "plan" ? <form action={shipStatus}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="status" value="road" /><button className="btn sm pri">🚚 طلعت</button></form> : null}
              {canReceive && s.status === "road" && s.to_inside !== false ? <form action={shipStatus}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="status" value="received" /><button className="btn sm gold">{s.kind === "transfer" ? "✓ تم الاستلام بمخزن الداخل" : "✓ تم التسليم للزبون"}</button></form> : null}
              {canMove && s.status === "plan" ? <form action={deleteShipment}><input type="hidden" name="id" value={s.id} /><ConfirmButton message="حذف النقلة؟">✕</ConfirmButton></form> : null}
            </span>
          </div>
          <div className="sub">{s.kh_shipment_orders.length} طلبية{s.depart_at ? <> · موعد الطلوع: <span className="num">{dtshow(s.depart_at)}</span></> : null}{s.received_at ? <> · {s.kind === "transfer" ? "استلمها" : "سلّمها"}: {s.received_by} <span className="num">{dtshow(s.received_at)}</span></> : null}{s.note ? ` · ${s.note}` : ""}</div>
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>العميل</th><th>الهاتف</th>{per ? <th>سعر النقلة</th> : null}</tr></thead>
            <tbody>{s.kh_shipment_orders.map((x) => (
              <tr key={x.order_id} style={x.returned_at ? { opacity: 0.6 } : undefined}><td><Link href={`/orders/${x.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(x.kh_orders)}</Link>
                {coords[x.order_id] ? <div className="sub num">🕘 {coords[x.order_id]}</div> : null}
                {x.returned_at ? <div><Tag tone="er">↩ مرتجعة</Tag></div> : s.kind === "delivery" && x.kh_orders?.location === "delivered" ? <div><Tag tone="ok">✓ تم التسليم</Tag></div> : null}
                {!x.returned_at && s.kind === "delivery" && x.kh_orders?.location !== "delivered" && s.status !== "received" && canDeliver ? <div style={{ marginTop: 4 }}><DeliveredBtn orderId={x.order_id} /></div> : null}
                {!x.returned_at && canReturn && s.kind === "delivery" && s.status !== "plan" ? <div style={{ marginTop: 4 }}><ReturnOrder orderId={x.order_id} shipId={s.id} label={ono(x.kh_orders)} /></div> : null}</td><td>{x.kh_orders?.statement}</td>
                <td>{x.kh_orders?.end_name ?? x.kh_orders?.kh_customers?.name ?? x.kh_orders?.customer_name}</td><td className="num">{x.kh_orders?.end_phone ?? x.kh_orders?.kh_customers?.phone ?? "—"}</td>{per ? <td><Money v={x.transport_price} /></td> : null}</tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={per ? 4 : 3}>{drv.length ? drv.map((d) => `${d.name}: ${Number(d.cost).toLocaleString("en-US")} ₪`).join(" · ") : "تكلفة النقل"}</td><td><Money v={total} /></td></tr></tfoot>
          </table></div>
        </div>
      );
    })}</>
  );
}
