import type { Ship } from "@/components/shipments-list";
import { db } from "@/lib/supabase/server";

/** Attach order info to shipments from the orders view (works for warehouse roles that can't read the orders table directly). */
export async function withOrders<T extends Pick<Ship, "kh_shipment_orders">>(ships: T[]): Promise<T[]> {
  const ids = [...new Set(ships.flatMap((s) => (s.kh_shipment_orders ?? []).map((x) => x.order_id)))];
  if (!ids.length) return ships;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("id, code, dealer_ref, statement, location, customer_name, cust_name, cust_phone, cust_city, end_name, end_phone, end_city, end_address, end_location, delivery_notes").in("id", ids);
  const m = new Map((data ?? []).map((o) => [o.id, { code: o.code, dealer_ref: o.dealer_ref, statement: o.statement, location: o.location, customer_name: o.customer_name, end_name: o.end_name, end_phone: o.end_phone, end_city: o.end_city, end_address: o.end_address, end_location: o.end_location, delivery_notes: o.delivery_notes, kh_customers: { name: o.cust_name, phone: o.cust_phone, city: o.cust_city } }]));
  return ships.map((s) => ({ ...s, kh_shipment_orders: (s.kh_shipment_orders ?? []).map((x) => ({ ...x, kh_orders: m.get(x.order_id) ?? null })) }));
}

/** بحث عن طلبية برقمها (أو رقم المصدر أو اسم الزبون أو البيان). */
export const orderMatch = (o: { code?: string | null; dealer_ref?: string | null; statement?: string | null; end_name?: string | null; cust_name?: string | null; ship_name?: string | null; end_phone?: string | null } | null | undefined, q?: string) => {
  const t = (q ?? "").trim().toLowerCase();
  if (!t) return true;
  if (!o) return false;
  return [o.code, o.dealer_ref, o.statement, o.end_name, o.cust_name, o.ship_name, o.end_phone].some((x) => (x ?? "").toLowerCase().includes(t));
};
/** النقلات اللي فيها طلبية مطابقة للبحث. */
export const filterShips = <S extends { kh_shipment_orders: { kh_orders: unknown }[] }>(list: S[], q?: string) =>
  (q ?? "").trim() ? list.filter((s) => s.kh_shipment_orders.some((x) => orderMatch(x.kh_orders as Parameters<typeof orderMatch>[0], q))) : list;
