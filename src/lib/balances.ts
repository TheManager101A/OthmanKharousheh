import { db } from "@/lib/supabase/server";

export type CustBal = {
  id: string; name: string; phone: string | null; city: string | null; region: string;
  orders: number; open: number; billed: number; transport: number; total: number;
  paidCash: number; chequesOpen: number; chequesCleared: number; bounced: number; paid: number; balance: number; uncovered: number;
};

/**
 * total   = orders' sale prices (not cancelled) + transport prices (مقاصة)
 * paid    = every payment except bounced cheques (pending cheques included)
 * balance = total − paid ; uncovered = total − cash/transfer/card − cleared cheques − pending cheques
 */
export async function customerBalances(): Promise<CustBal[]> {
  const sb = await db();
  const [c, o, p, t] = await Promise.all([
    sb.from("kh_customers").select("id, name, phone, city, region").order("name").limit(5000),
    sb.from("kh_orders").select("id, customer_id, sale_price, cancelled, sold").limit(20000),
    sb.from("kh_payments").select("customer_id, amount, method, cheque_status").limit(50000),
    sb.from("kh_shipment_orders").select("order_id, transport_price").limit(50000),
  ]);
  const map = new Map<string, CustBal>();
  (c.data ?? []).forEach((x) => map.set(x.id, { ...x, orders: 0, open: 0, billed: 0, transport: 0, total: 0, paidCash: 0, chequesOpen: 0, chequesCleared: 0, bounced: 0, paid: 0, balance: 0, uncovered: 0 }));
  const orderCust = new Map<string, string>();
  (o.data ?? []).forEach((x) => {
    const m = x.customer_id && map.get(x.customer_id);
    if (!m || x.cancelled) return;
    orderCust.set(x.id, x.customer_id!);
    m.orders++; m.billed += Number(x.sale_price);
    if (x.sold !== "yes") m.open++;
  });
  (t.data ?? []).forEach((x) => { const cid = orderCust.get(x.order_id); const m = cid && map.get(cid); if (m) m.transport += Number(x.transport_price); });
  (p.data ?? []).forEach((x) => {
    const m = x.customer_id && map.get(x.customer_id);
    if (!m) return;
    const a = Number(x.amount);
    if (x.method !== "cheque") m.paidCash += a;
    else if (x.cheque_status === "bounced") m.bounced += a;
    else if (x.cheque_status === "cleared") m.chequesCleared += a;
    else m.chequesOpen += a;
  });
  return [...map.values()].map((m) => {
    const total = m.billed + m.transport, paid = m.paidCash + m.chequesCleared + m.chequesOpen;
    return { ...m, total, paid, balance: total - paid, uncovered: total - paid };
  });
}
