import { db } from "@/lib/supabase/server";

export type OrderRow = {
  id: string; no: number; code: string | null; order_date: string; customer_id: string | null; customer_name: string | null;
  statement: string | null; details: string | null; urgent: boolean;
  wood_ready: string; fabric_ready: string; mfg_ready: string; fabric_needed: string; fabric_name: string | null;
  fabric_supplier_id: string | null; fabric_order_date: string | null; fabric_received: string; workshop_id: string | null;
  fabric_got: string; fabric_returned: string; loaded: string; sold: string; sale_price: number; region: string;
  load_date: string | null; sale_date: string | null; due_date: string | null; warehouse_id: string | null; wh_received_at: string | null;
  cancelled: boolean; notes: string | null; created_at: string; updated_at: string;
  cust_name: string | null; cust_phone: string | null; cust_city: string | null; cust_address: string | null;
  workshop_name: string | null; supplier_name: string | null; warehouse_name: string | null;
  paid: number; remaining: number; stage: string; late: boolean;
  type: string; priority: string; for_mahdi: string; for_abu_nasser: string; discount_pct: number; progress: number; depts: Record<string, number>;
  carpenter_details: string | null; cutter_details: string | null; carp_printed_at: string | null; cut_printed_at: string | null;
  fabric_available: string | null; fabric_expected_date: string | null; fabric_cost: number; wood_cost: number; expected_profit: number;
  carpenter_drawing: string | null; cutter_drawing: string | null; location: string; inside_received_at: string | null;
  delivered_at: string | null; delivery_appt: string | null; transport_total: number; warranty_until: string | null;
};

export async function lookups() {
  const sb = await db();
  const [w, s, wh, c] = await Promise.all([
    sb.from("kh_workshops").select("id, name, kind, phone, active").order("name"),
    sb.from("kh_suppliers").select("id, name, kind, phone, active, notes").order("name"),
    sb.from("kh_warehouses").select("id, name, location, keeper_id, active").order("name"),
    sb.from("kh_customers").select("id, name, phone, city, region").order("name").limit(2000),
  ]);
  return { workshops: w.data ?? [], suppliers: s.data ?? [], warehouses: wh.data ?? [], customers: c.data ?? [] };
}

export async function vatRates(): Promise<{ w: number; i: number }> {
  const sb = await db();
  const { data } = await sb.from("kh_settings").select("value").eq("key", "vat").maybeSingle();
  const v = (data?.value ?? {}) as { w?: number; i?: number };
  return { w: Number(v.w ?? 16), i: Number(v.i ?? 18) };
}

export async function company(): Promise<{ name: string; phone: string; address: string; dealer_no: string }> {
  const sb = await db();
  const { data } = await sb.from("kh_settings").select("value").eq("key", "company").maybeSingle();
  const v = (data?.value ?? {}) as Record<string, string>;
  return { name: v.name || "مفروشات عثمان خروشة", phone: v.phone || "", address: v.address || "", dealer_no: v.dealer_no || "" };
}

/** Active staff directory (id → name) via a definer function, readable by every staff member. */
export async function staffDirectory(): Promise<{ id: string; full_name: string; role: string }[]> {
  const sb = await db();
  const { data } = await sb.rpc("kh_staff_list");
  return (data ?? []) as { id: string; full_name: string; role: string }[];
}
