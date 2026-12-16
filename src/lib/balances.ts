import { db } from "@/lib/supabase/server";

export type CustBal = { id: string; name: string; phone: string | null; city: string | null; region: string; orders: number; open: number; billed: number; paid: number; balance: number };

/** Billed = sale price of non-cancelled orders; paid = payments except bounced cheques. */
export async function customerBalances(): Promise<CustBal[]> {
  const sb = await db();
  const [c, o, p] = await Promise.all([
    sb.from("kh_customers").select("id, name, phone, city, region").order("name").limit(5000),
    sb.from("kh_orders").select("customer_id, sale_price, cancelled, sold").limit(20000),
    sb.from("kh_payments").select("customer_id, amount, cheque_status").limit(50000),
  ]);
  const map = new Map<string, CustBal>();
  (c.data ?? []).forEach((x) => map.set(x.id, { ...x, orders: 0, open: 0, billed: 0, paid: 0, balance: 0 }));
  (o.data ?? []).forEach((x) => {
    const m = x.customer_id && map.get(x.customer_id);
    if (!m || x.cancelled) return;
    m.orders++; m.billed += Number(x.sale_price);
    if (x.sold !== "yes") m.open++;
  });
  (p.data ?? []).forEach((x) => {
    const m = x.customer_id && map.get(x.customer_id);
    if (!m || x.cheque_status === "bounced") return;
    m.paid += Number(x.amount);
  });
  return [...map.values()].map((m) => ({ ...m, balance: m.billed - m.paid }));
}
