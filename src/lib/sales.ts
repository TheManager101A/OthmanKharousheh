import type { OrderRow } from "@/lib/data";
import { db } from "@/lib/supabase/server";

/** بيع = طلبية طلعت ووصلت الزبون (أو متعلّمة «بيع الطلبية» من نظام الإكسل). */
export type Sale = {
  id: string; code: string | null; dealer_ref: string | null; statement: string | null; customer_id: string | null; cust_name: string | null;
  day: string; price: number; transport: number; paid: number; remaining: number; cost: number; profit: number;
};

const jerusalemDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(iso));

export async function salesList(): Promise<Sale[]> {
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("cancelled", false).or("location.eq.delivered,sold.eq.yes").order("no", { ascending: false }).limit(10000);
  return ((data ?? []) as OrderRow[]).map((o) => {
    const day = o.delivered_at ? jerusalemDay(o.delivered_at) : (o.sale_date ?? o.order_date);
    const price = Number(o.sale_price) || 0;
    const cost = (Number(o.wood_cost) || 0) + (Number(o.fabric_cost) || 0);
    return {
      id: o.id, code: o.code, dealer_ref: o.dealer_ref, statement: o.statement, customer_id: o.customer_id, cust_name: o.cust_name ?? o.customer_name,
      day, price, transport: Number(o.transport_total) || 0, paid: Number(o.paid) || 0, remaining: Number(o.remaining) || 0, cost, profit: price - cost,
    };
  }).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export type Totals = { count: number; price: number; transport: number; paid: number; remaining: number; cost: number; profit: number };
export const sumSales = (rows: Sale[]): Totals => rows.reduce((t, r) => ({
  count: t.count + 1, price: t.price + r.price, transport: t.transport + r.transport, paid: t.paid + r.paid,
  remaining: t.remaining + r.remaining, cost: t.cost + r.cost, profit: t.profit + r.profit,
}), { count: 0, price: 0, transport: 0, paid: 0, remaining: 0, cost: 0, profit: 0 });

export const MONTHS_AR = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
export const monthName = (m: string) => `${MONTHS_AR[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
