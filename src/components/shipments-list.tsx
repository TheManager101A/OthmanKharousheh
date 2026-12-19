import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { Empty, Money, Tag } from "@/components/ui";
import { dtshow } from "@/lib/format";
import { deleteShipment, shipStatus } from "@/app/(app)/delivery/actions";

export type Ship = {
  id: string; no: number; kind: string; driver_name: string; driver_phone: string | null; vehicle: string | null; depart_at: string | null;
  status: string; received_at: string | null; received_by: string | null; note: string | null;
  kh_shipment_orders: { order_id: string; transport_price: number; kh_orders: { code: string | null; statement: string | null; customer_name: string | null; end_name: string | null; end_phone: string | null; end_city: string | null; end_address: string | null; end_location: string | null; kh_customers: { name: string; phone: string | null; city: string | null } | null } | null }[];
};
export const SHIP_SELECT = "*, kh_shipment_orders(order_id, transport_price, kh_orders(code, statement, customer_name, end_name, end_phone, end_city, end_address, end_location, kh_customers(name, phone, city)))";

const ST: Record<string, Record<string, [string, string]>> = {
  transfer: { plan: ["مخططة", "wn"], road: ["طلعت — بالطريق لمخزن الداخل", "in"], received: ["استلمها مخزن الداخل", "ok"] },
  delivery: { plan: ["مخططة", "wn"], road: ["طلعت للزبون", "in"], received: ["تم التسليم للزبون", "ok"] },
};

/** Shipments with their orders, status buttons and a printable ticket. */
export function ShipmentsList({ ships, canMove, canReceive }: { ships: Ship[]; canMove: boolean; canReceive: boolean }) {
  if (!ships.length) return <Empty>لا نقلات</Empty>;
  return (
    <>{ships.map((s) => {
      const st = ST[s.kind][s.status];
      const total = s.kh_shipment_orders.reduce((a, x) => a + Number(x.transport_price), 0);
      return (
        <div key={s.id} className="card">
          <div className="hd">
            <h2>نقلة #{s.no} · {s.driver_name} <span className="sub num">{s.driver_phone ?? ""} {s.vehicle ? `· ${s.vehicle}` : ""}</span></h2>
            <span className="acts">
              <Tag tone={st[1]}>{st[0]}</Tag>
              <Link href={`/delivery/${s.id}`} className="btn sm">🖨 التيكت</Link>
              {canMove && s.status === "plan" ? <form action={shipStatus}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="status" value="road" /><button className="btn sm pri">🚚 طلعت</button></form> : null}
              {canReceive && s.status === "road" ? <form action={shipStatus}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="status" value="received" /><button className="btn sm gold">{s.kind === "transfer" ? "✓ تم الاستلام بمخزن الداخل" : "✓ تم التسليم للزبون"}</button></form> : null}
              {canMove && s.status === "plan" ? <form action={deleteShipment}><input type="hidden" name="id" value={s.id} /><ConfirmButton message="حذف النقلة؟">✕</ConfirmButton></form> : null}
            </span>
          </div>
          <div className="sub">موعد الطلوع: <span className="num">{dtshow(s.depart_at)}</span>{s.received_at ? <> · {s.kind === "transfer" ? "استلمها" : "سلّمها"}: {s.received_by} <span className="num">{dtshow(s.received_at)}</span></> : null}{s.note ? ` · ${s.note}` : ""}</div>
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>العميل</th><th>الهاتف</th><th>سعر النقلة</th></tr></thead>
            <tbody>{s.kh_shipment_orders.map((x) => (
              <tr key={x.order_id}><td><Link href={`/orders/${x.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{x.kh_orders?.code}</Link></td><td>{x.kh_orders?.statement}</td>
                <td>{x.kh_orders?.end_name ?? x.kh_orders?.kh_customers?.name ?? x.kh_orders?.customer_name}</td><td className="num">{x.kh_orders?.end_phone ?? x.kh_orders?.kh_customers?.phone ?? "—"}</td><td><Money v={x.transport_price} /></td></tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>مجموع النقل</td><td><Money v={total} /></td></tr></tfoot>
          </table></div>
        </div>
      );
    })}</>
  );
}
