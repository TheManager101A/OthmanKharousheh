"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEdit, getMe, guard } from "@/lib/auth";
import { FAB_VALUES, FLAG_COLS, YN_VALUES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);
const orNull = (v: string) => (v === "" ? null : v);
const fail = (m?: string): FS => ({ error: m ?? "ما قدرت أنفّذ العملية، جرّب مرة ثانية" });

function refresh(id?: string) {
  revalidatePath("/orders", "layout");
  revalidatePath("/warehouse", "layout");
  revalidatePath("/dash");
  if (id) revalidatePath(`/orders/${id}`);
}

/** Excel-style coloured cell: change one tri-state column of one order. */
export async function setFlag(id: string, field: string, value: string): Promise<FS> {
  const me = await getMe();
  if (!me) return fail("انتهت الجلسة");
  const col = FLAG_COLS.find((c) => c.key === field);
  if (!col) return fail();
  const allowed = col.kind === "yn" ? YN_VALUES : FAB_VALUES;
  if (!(allowed as string[]).includes(value)) return fail();
  const ok = canEdit(me, "orders") || (field === "loaded" && (canEdit(me, "inv") || canEdit(me, "deliv")));
  if (!ok) return fail("صلاحيتك للعرض فقط");
  const sb = await db();
  const { error } = await sb.from("kh_orders").update({ [field]: value }).eq("id", id);
  if (error) return fail();
  refresh(id);
  return { ok: "تم" };
}

const EDITABLE = new Set(["workshop_id", "urgent", "sale_price", "due_date", "fabric_name", "fabric_supplier_id", "fabric_order_date", "load_date", "sale_date", "cancelled"]);
export async function setField(id: string, field: string, value: string): Promise<FS> {
  await guard("orders", "e");
  if (!EDITABLE.has(field)) return fail();
  let v: string | number | boolean | null = value;
  if (field === "urgent" || field === "cancelled") v = value === "true";
  else if (field === "sale_price") { v = Number(value); if (!(v >= 0)) return fail("السعر غير صحيح"); }
  else v = orNull(value);
  const sb = await db();
  const { error } = await sb.from("kh_orders").update({ [field]: v }).eq("id", id);
  if (error) return fail();
  refresh(id);
  return { ok: "تم" };
}

async function resolveCustomer(fd: FormData): Promise<{ id: string | null; name: string | null; error?: string }> {
  const sb = await db();
  const existing = str(fd, "customer_id");
  if (existing) return { id: existing, name: null };
  const name = str(fd, "new_customer");
  if (!name) return { id: null, name: null, error: "اختر زبوناً أو اكتب اسم زبون جديد" };
  const { data, error } = await sb.from("kh_customers").insert({
    name, phone: orNull(str(fd, "new_phone")), city: orNull(str(fd, "new_city")), region: str(fd, "region") === "i" ? "i" : "w",
  }).select("id").single();
  if (error || !data) return { id: null, name: null, error: "ما قدرت أضيف الزبون" };
  return { id: data.id, name };
}

type Line = { name: string; spec: string; qty: number; price: number };
function readLines(fd: FormData): Line[] {
  const names = fd.getAll("item_name").map(String), specs = fd.getAll("item_spec").map(String);
  const qtys = fd.getAll("item_qty").map(Number), prices = fd.getAll("item_price").map(Number);
  return names.map((n, i) => ({ name: n.trim(), spec: (specs[i] ?? "").trim(), qty: qtys[i] > 0 ? qtys[i] : 1, price: prices[i] >= 0 ? prices[i] : 0 })).filter((l) => l.name);
}

export async function createOrder(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("orders", "e");
  const lines = readLines(fd);
  if (!lines.length && !str(fd, "statement")) return fail("اكتب البيان أو أضف بنداً واحداً على الأقل");
  const cust = await resolveCustomer(fd);
  if (cust.error) return fail(cust.error);
  const sb = await db();
  const itemsTotal = lines.reduce((a, l) => a + l.qty * l.price, 0);
  const price = str(fd, "sale_price") ? num(fd, "sale_price") : itemsTotal;
  const fabricNeeded = str(fd, "fabric_needed") || "none";
  const { data: o, error } = await sb.from("kh_orders").insert({
    code: orNull(str(fd, "code")),
    order_date: str(fd, "order_date") || undefined,
    customer_id: cust.id,
    statement: orNull(str(fd, "statement")) ?? lines[0]?.name ?? null,
    details: orNull(str(fd, "details")),
    urgent: fd.get("urgent") === "on",
    fabric_needed: fabricNeeded,
    fabric_name: orNull(str(fd, "fabric_name")),
    fabric_supplier_id: orNull(str(fd, "fabric_supplier_id")),
    fabric_order_date: fabricNeeded === "yes" || fabricNeeded === "less" ? (str(fd, "fabric_order_date") || str(fd, "order_date") || null) : null,
    workshop_id: orNull(str(fd, "workshop_id")),
    sale_price: price,
    region: str(fd, "region") === "i" ? "i" : "w",
    due_date: orNull(str(fd, "due_date")),
    warehouse_id: orNull(str(fd, "warehouse_id")),
    notes: orNull(str(fd, "notes")),
    created_by: me.id,
  }).select("id, no, code").single();
  if (error || !o) return fail(error?.message?.includes("kh_orders_code_key") ? "رمز الطلبية مستخدم لطلبية ثانية" : undefined);
  if (!o.code) await sb.from("kh_orders").update({ code: `KH-${String(o.no).padStart(4, "0")}` }).eq("id", o.id);
  if (lines.length) await sb.from("kh_order_items").insert(lines.map((l, i) => ({ order_id: o.id, ...l, sort: i })));
  const dep = num(fd, "deposit");
  if (dep > 0) {
    await sb.from("kh_payments").insert({
      order_id: o.id, customer_id: cust.id, amount: dep, method: str(fd, "deposit_method") || "cash",
      cheque_status: str(fd, "deposit_method") === "cheque" ? "pending" : null, note: "عربون", created_by: me.id,
    });
  }
  refresh();
  redirect(`/orders/${o.id}?created=1`);
}

export async function updateOrder(_p: FS, fd: FormData): Promise<FS> {
  await guard("orders", "e");
  const id = str(fd, "id");
  const sb = await db();
  const { error } = await sb.from("kh_orders").update({
    code: orNull(str(fd, "code")),
    order_date: str(fd, "order_date"),
    customer_id: orNull(str(fd, "customer_id")),
    statement: orNull(str(fd, "statement")),
    details: orNull(str(fd, "details")),
    urgent: fd.get("urgent") === "on",
    fabric_name: orNull(str(fd, "fabric_name")),
    fabric_supplier_id: orNull(str(fd, "fabric_supplier_id")),
    fabric_order_date: orNull(str(fd, "fabric_order_date")),
    workshop_id: orNull(str(fd, "workshop_id")),
    sale_price: num(fd, "sale_price"),
    region: str(fd, "region") === "i" ? "i" : "w",
    due_date: orNull(str(fd, "due_date")),
    load_date: orNull(str(fd, "load_date")),
    sale_date: orNull(str(fd, "sale_date")),
    warehouse_id: orNull(str(fd, "warehouse_id")),
    notes: orNull(str(fd, "notes")),
  }).eq("id", id);
  if (error) return fail(error.message.includes("kh_orders_code_key") ? "رمز الطلبية مستخدم لطلبية ثانية" : undefined);
  refresh(id);
  return { ok: "تم حفظ التعديلات" };
}

export async function addItem(_p: FS, fd: FormData): Promise<FS> {
  await guard("orders", "e");
  const id = str(fd, "id");
  if (!str(fd, "name")) return fail("اكتب اسم البند");
  const sb = await db();
  const { error } = await sb.from("kh_order_items").insert({ order_id: id, name: str(fd, "name"), spec: orNull(str(fd, "spec")), qty: num(fd, "qty") || 1, price: num(fd, "price") });
  if (error) return fail();
  if (fd.get("add_to_price") === "on") {
    const { data } = await sb.from("kh_order_items").select("qty, price").eq("order_id", id);
    const total = (data ?? []).reduce((a, x) => a + Number(x.qty) * Number(x.price), 0);
    await sb.from("kh_orders").update({ sale_price: total }).eq("id", id);
  }
  refresh(id);
  return { ok: "أُضيف البند" };
}

export async function removeItem(fd: FormData) {
  await guard("orders", "e");
  const sb = await db();
  await sb.from("kh_order_items").delete().eq("id", str(fd, "item"));
  refresh(str(fd, "id"));
}

export async function addNote(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me) return fail();
  const text = str(fd, "text");
  if (!text) return fail("اكتب الملاحظة");
  const sb = await db();
  const { error } = await sb.from("kh_order_log").insert({ order_id: str(fd, "id"), staff_name: me.name, text });
  if (error) return fail();
  refresh(str(fd, "id"));
  return { ok: "أُضيفت الملاحظة" };
}

export async function addPayment(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "orders") || canEdit(me, "fin"))) return fail("لا تملك صلاحية تسجيل دفعات");
  const amount = num(fd, "amount");
  if (!(amount > 0)) return fail("اكتب مبلغاً صحيحاً");
  const method = str(fd, "method") || "cash";
  const sb = await db();
  let customerId = orNull(str(fd, "customer_id"));
  if (!customerId && str(fd, "order_id")) {
    const { data: ord } = await sb.from("kh_orders").select("customer_id").eq("id", str(fd, "order_id")).maybeSingle();
    customerId = ord?.customer_id ?? null;
  }
  const { error } = await sb.from("kh_payments").insert({
    order_id: orNull(str(fd, "order_id")), customer_id: customerId, amount, method,
    paid_on: str(fd, "paid_on") || undefined,
    cheque_no: method === "cheque" ? orNull(str(fd, "cheque_no")) : null,
    cheque_bank: method === "cheque" ? orNull(str(fd, "cheque_bank")) : null,
    cheque_due: method === "cheque" ? orNull(str(fd, "cheque_due")) : null,
    cheque_status: method === "cheque" ? "pending" : null,
    note: orNull(str(fd, "note")), created_by: me.id,
  });
  if (error) return fail();
  if (str(fd, "order_id")) {
    await sb.from("kh_order_log").insert({ order_id: str(fd, "order_id"), staff_name: me.name, text: `دفعة ${amount} ₪ (${method === "cheque" ? "شيك" : method === "transfer" ? "تحويل" : method === "card" ? "بطاقة" : "نقد"})` });
  }
  refresh(str(fd, "order_id") || undefined);
  revalidatePath("/finance", "layout");
  revalidatePath("/customers", "layout");
  return { ok: "سُجّلت الدفعة" };
}

export async function deleteOrder(fd: FormData) {
  await guard("orders", "m");
  const sb = await db();
  await sb.from("kh_orders").delete().eq("id", str(fd, "id"));
  refresh();
  redirect("/orders");
}

export async function receiveInWarehouse(fd: FormData) {
  await guard("inv", "e");
  const sb = await db();
  await sb.from("kh_orders").update({ wh_received_at: new Date().toISOString(), warehouse_id: orNull(str(fd, "warehouse_id")) }).eq("id", str(fd, "id"));
  refresh(str(fd, "id"));
}
