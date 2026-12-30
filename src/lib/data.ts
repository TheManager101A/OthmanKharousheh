import { db } from "@/lib/supabase/server";

export type OrderRow = {
  id: string; no: number; code: string | null; order_date: string; customer_id: string | null; customer_name: string | null;
  statement: string | null; details: string | null; details_he: string | null; delivery_notes: string | null; urgent: boolean;
  wood_ready: string; fabric_ready: string; mfg_ready: string; fabric_needed: string; fabric_name: string | null;
  fabric_supplier_id: string | null; fabric_order_date: string | null; fabric_received: string; workshop_id: string | null;
  fabric_got: string; fabric_returned: string; loaded: string; sold: string; sale_price: number; region: string;
  load_date: string | null; sale_date: string | null; due_date: string | null; warehouse_id: string | null; wh_received_at: string | null;
  cancelled: boolean; notes: string | null; created_at: string; updated_at: string;
  cust_name: string | null; cust_phone: string | null; cust_city: string | null; cust_address: string | null;
  workshop_name: string | null; supplier_name: string | null; warehouse_name: string | null;
  paid: number; remaining: number; stage: string; late: boolean;
  type: string; priority: string; for_mahdi: string; for_abu_nasser: string; discount_pct: number; progress: number; depts: Record<string, number>;
  carpenter_details: string | null; cutter_details: string | null; carp_printed_at: string | null; cut_printed_at: string | null; carp_sent_at: string | null; cut_sent_at: string | null;
  fabric_available: string | null; fabric_expected_date: string | null; fabric_cost: number; wood_cost: number; expected_profit: number;
  carpenter_drawing: string | null; cutter_drawing: string | null; location: string; inside_received_at: string | null;
  delivered_at: string | null; delivery_appt: string | null; transport_total: number; warranty_until: string | null;
  dealer_ref: string | null; end_name: string | null; end_phone: string | null; end_phone2: string | null; end_city: string | null; end_address: string | null; end_location: string | null;
  on_hold: boolean; hold_reason: string | null; hold_at: string | null; hold_by: string | null; price_mode: string;
  ship_name: string | null; ship_phone: string | null; ship_city: string | null; ship_address: string | null; notes_unseen: number;
  qty: number; driver_fee: number | null; approved: boolean; approved_by: string | null; approved_at: string | null; edits_pending: number;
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

export async function company(): Promise<{ name: string; phone: string; address: string; dealer_no: string; whatsapp: string }> {
  const sb = await db();
  const { data } = await sb.from("kh_settings").select("value").eq("key", "company").maybeSingle();
  const v = (data?.value ?? {}) as Record<string, string>;
  return { name: v.name || "مفروشات عثمان خروشة", phone: v.phone || "", address: v.address || "", dealer_no: v.dealer_no || "", whatsapp: v.whatsapp || "" };
}

/** Active staff directory (id → name) via a definer function, readable by every staff member. */
export async function staffDirectory(): Promise<{ id: string; full_name: string; role: string }[]> {
  const sb = await db();
  const { data } = await sb.rpc("kh_staff_list");
  return (data ?? []) as { id: string; full_name: string; role: string }[];
}

/** Preview of the next automatic order code (KH- + 2-digit year + 4-digit yearly sequence). The database assigns the real one. */
export async function nextOrderCode(day: string): Promise<string> {
  const yy = day.slice(2, 4);
  const sb = await db();
  const { data } = await sb.from("kh_orders").select("code").like("code", `KH-${yy}%`).order("code", { ascending: false }).limit(50);
  const max = (data ?? []).reduce((m, r) => { const x = /^KH-\d{2}(\d{4})$/.exec(r.code ?? ""); return x ? Math.max(m, Number(x[1])) : m; }, 0);
  return `KH-${yy}${String(max + 1).padStart(4, "0")}`;
}

/** Everything the order form needs to edit an existing order. */
export async function orderFormInit(id: string) {
  const sb = await db();
  const [{ data: o }, { data: it }, { data: fb }] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle(),
    sb.from("kh_order_items").select("kind, name, spec, price, sort, qty").eq("order_id", id).order("sort"),
    sb.from("kh_order_fabrics").select("*").eq("order_id", id).order("sort"),
  ]);
  if (!o) return null;
  const fabrics = (fb ?? []).map((f) => ({ fabric_name: f.fabric_name, supplier_id: f.supplier_id ?? "", qty: f.qty ?? "", cost: String(f.cost ?? ""), available: f.available, order_date: f.order_date ?? "", expected_date: f.expected_date ?? "", received: !!f.received }));
  // طلبيات قديمة قبل جدول الأقمشة
  if (!fabrics.length && o.fabric_name) fabrics.push({ fabric_name: o.fabric_name, supplier_id: o.fabric_supplier_id ?? "", qty: "", cost: String(o.fabric_cost ?? ""), available: o.fabric_available === "no" ? "no" : "yes", order_date: o.fabric_order_date ?? "", expected_date: o.fabric_expected_date ?? "", received: ["yes", "exist"].includes(o.fabric_received) });
  return {
    ...o,
    items: (it ?? []).filter((x) => x.kind === "item").map((x) => ({ name: x.name, spec: x.spec ?? "", qty: String(x.qty ?? 1) })),
    prices: (it ?? []).filter((x) => x.kind === "price").map((x) => ({ name: x.name, price: String(x.price ?? "") })),
    fabrics,
  };
}

export type FabricLine = {
  id: string; order_id: string; supplier_id: string | null; supplier_name: string | null; supplier_phone: string | null; supplier_whatsapp: string | null; dealer_ref: string | null; fabric_name: string; qty: string | null; cost: number;
  order_date: string | null; expected_date: string | null; received: boolean;
  code: string | null; statement: string | null; cust_name: string | null; due_date: string | null; late: boolean; cutter_details: string | null;
};
/** Fabric that has to be ordered for live orders, one row per fabric type (each with its own supplier). */
export async function fabricLines(): Promise<FabricLine[]> {
  const sb = await db();
  const { data } = await sb.from("kh_order_fabrics")
    .select("id, order_id, supplier_id, fabric_name, qty, cost, order_date, expected_date, received, kh_suppliers(name, phone, whatsapp), kh_orders!inner(code, dealer_ref, statement, due_date, cancelled, sold, cutter_details, customer_name, kh_customers(name))")
    .eq("available", "no").eq("kh_orders.cancelled", false).eq("kh_orders.approved", true).order("expected_date", { ascending: true, nullsFirst: false }).limit(2000);
  const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  return (data ?? []).map((r) => {
    const o = r.kh_orders as unknown as { code: string | null; dealer_ref: string | null; statement: string | null; due_date: string | null; sold: string; cutter_details: string | null; customer_name: string | null; kh_customers: { name: string } | null };
    return {
      id: r.id, order_id: r.order_id, supplier_id: r.supplier_id, supplier_name: (r.kh_suppliers as unknown as { name: string } | null)?.name ?? null, supplier_phone: (r.kh_suppliers as unknown as { phone: string | null } | null)?.phone ?? null, supplier_whatsapp: (r.kh_suppliers as unknown as { whatsapp: string | null } | null)?.whatsapp ?? null, dealer_ref: o.dealer_ref,
      fabric_name: r.fabric_name, qty: r.qty, cost: Number(r.cost) || 0, order_date: r.order_date, expected_date: r.expected_date, received: r.received,
      code: o.code, statement: o.statement, cust_name: o.kh_customers?.name ?? o.customer_name, due_date: o.due_date,
      late: !!o.due_date && o.due_date < t && o.sold !== "yes", cutter_details: o.cutter_details,
    };
  });
}

export type SupplierFabricLine = {
  id: string; order_id: string; date: string; code: string | null; statement: string | null; cust_name: string | null;
  fabric_name: string; qty: string | null; cost: number; received: boolean; available: string; cancelled: boolean;
};
/** كل طلبيات القماش من مورد (سطر لكل قماش بطلبية)، بتاريخ طلبه — أو تاريخ إضافته إذا لسا ما انطلب — بين تاريخين. */
export async function supplierFabricLines(supplierId: string, from?: string, to?: string): Promise<SupplierFabricLine[]> {
  const sb = await db();
  const { data } = await sb.from("kh_order_fabrics")
    .select("id, order_id, fabric_name, qty, cost, received, available, order_date, created_at, kh_orders!inner(code, statement, cancelled, customer_name, kh_customers(name))")
    .eq("supplier_id", supplierId).limit(5000);
  return (data ?? []).map((r) => {
    const o = r.kh_orders as unknown as { code: string | null; statement: string | null; cancelled: boolean; customer_name: string | null; kh_customers: { name: string } | null };
    return {
      id: r.id, order_id: r.order_id, date: r.order_date ?? String(r.created_at).slice(0, 10), code: o.code, statement: o.statement,
      cust_name: o.kh_customers?.name ?? o.customer_name, fabric_name: r.fabric_name, qty: r.qty, cost: Number(r.cost) || 0,
      received: !!r.received, available: r.available, cancelled: !!o.cancelled,
    };
  }).filter((l) => (!from || l.date >= from) && (!to || l.date <= to))
    .sort((a, b) => (a.date === b.date ? (a.code ?? "").localeCompare(b.code ?? "") : a.date < b.date ? -1 : 1));
}
