"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEdit, getMe, guard } from "@/lib/auth";
import { DEPTS, FAB_VALUES, FLAG_COLS, YN_VALUES } from "@/lib/meta";
import { cleanDrawing, cleanRich, richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";
import { addDays, today } from "@/lib/format";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);
const orNull = (v: string) => (v === "" ? null : v);
const fail = (m?: string): FS => ({ error: m ?? "ما قدرت أنفّذ العملية، جرّب مرة ثانية" });

/** Initial values of the Excel tri-state columns, as entered in the new-order form. */
function flagValues(fd: FormData) {
  const out: Record<string, string> = {};
  for (const c of FLAG_COLS) {
    const v = String(fd.get(c.key) ?? "");
    if (v && ((c.kind === "yn" ? YN_VALUES : FAB_VALUES) as string[]).includes(v)) out[c.key] = v;
  }
  return out;
}

const SHIP_LOCK = "الطلبية محطوطة بنقلة — ما بتتغيّر جاهزيتها. شيلها من النقلة أول (التوصيل ← تعديل النقلة)";

function refresh(id?: string) {
  revalidatePath("/orders", "layout");
  revalidatePath("/production", "layout");
  revalidatePath("/dash", "layout");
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
  if (error) return fail(error.message.includes("IN_SHIPMENT") ? SHIP_LOCK : undefined);
  refresh(id);
  return { ok: "تم" };
}

const EDITABLE = new Set(["type", "priority", "workshop_id", "urgent", "sale_price", "due_date", "fabric_name", "fabric_supplier_id", "fabric_order_date", "load_date", "sale_date", "cancelled"]);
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
  const name = str(fd, "customer_name") || str(fd, "new_customer");
  if (!name) return { id: null, name: null, error: "اكتب اسم العميل" };
  const { data: found } = await sb.from("kh_customers").select("id, phone, city, address").eq("name", name).limit(1).maybeSingle();
  if (found) {
    const upd: Record<string, string> = {};
    if (str(fd, "phone") && !found.phone) upd.phone = str(fd, "phone");
    if (str(fd, "city") && !found.city) upd.city = str(fd, "city");
    if (str(fd, "address") && !found.address) upd.address = str(fd, "address");
    if (Object.keys(upd).length) await sb.from("kh_customers").update(upd).eq("id", found.id);
    return { id: found.id, name };
  }
  const { data, error } = await sb.from("kh_customers").insert({
    name, phone: orNull(str(fd, "phone")), city: orNull(str(fd, "city")), address: orNull(str(fd, "address")), region: "w",
  }).select("id").single();
  if (error || !data) return { id: null, name: null, error: "ما قدرت أضيف الزبون" };
  return { id: data.id, name };
}

/** العنوان بمربع واحد: رابط الخرائط بينفصل لحاله (للشوفير يفتحه)، والباقي (المدينة والعنوان) بينحفظ كعنوان. */
function addressFields(fd: FormData) {
  if (!fd.has("end_address_full")) return {};
  const full = str(fd, "end_address_full").slice(0, 2000);
  const url = full.match(/https?:\/\/\S+/i)?.[0] ?? null;
  const rest = (url ? full.replace(url, "") : full).split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  return { end_city: null, end_address: orNull(rest), end_location: url };
}

/** Order fields from the order form (new and edit share it). */
function orderFields(fd: FormData) {
  return {
    order_date: str(fd, "order_date") || undefined,
    statement: orNull(str(fd, "statement")),
    urgent: fd.get("urgent") === "on",
    dealer_ref: orNull(str(fd, "dealer_ref")),
    end_name: orNull(str(fd, "end_name")), end_phone: orNull(str(fd, "end_phone")), end_phone2: orNull(str(fd, "end_phone2")),
    ...addressFields(fd),
    delivery_notes: orNull(str(fd, "delivery_notes").slice(0, 2000)),
    carpenter_details: richText(str(fd, "carpenter_details")) || cleanDrawing(str(fd, "carpenter_drawing")) ? cleanRich(str(fd, "carpenter_details")) : null,
    cutter_details: richText(str(fd, "cutter_details")) || cleanDrawing(str(fd, "cutter_drawing")) ? cleanRich(str(fd, "cutter_details")) : null,
    carpenter_drawing: cleanDrawing(str(fd, "carpenter_drawing")),
    cutter_drawing: cleanDrawing(str(fd, "cutter_drawing")),
    details: richText(str(fd, "details")) ? cleanRich(str(fd, "details")) : null,
    details_he: richText(str(fd, "details_he")) ? cleanRich(str(fd, "details_he")) : null,
    ...(fd.has("wood_cost") ? { wood_cost: num(fd, "wood_cost") } : {}),
    sale_price: num(fd, "sale_price"),
    qty: Math.max(0.25, Math.round(num(fd, "qty") * 4) / 4 || 1),
    driver_fee: Math.max(0, num(fd, "driver_fee")),
    price_mode: str(fd, "price_mode") === "lines" ? "lines" : "total",
    ...(fd.has("due_date") ? { due_date: orNull(str(fd, "due_date")) } : {}),
    load_date: orNull(str(fd, "load_date")),
    sale_date: orNull(str(fd, "sale_date")),
    ...(fd.has("notes") ? { notes: orNull(str(fd, "notes")) } : {}),
    ...flagValues(fd),
  };
}

/** موعد التسليم وملاحظات الطلبية للمدير بس. */
function managerOnly<T extends { due_date?: string | null; notes?: string | null }>(f: T, role: string): T {
  if (role === "gm") return f;
  const { due_date: _d, notes: _n, ...rest } = f;
  void _d; void _n;
  return rest as T;
}

type Lines = { items: { name: string; spec: string | null; qty: number }[]; prices: { name: string; price: number }[]; fabrics: { fabric_name: string; supplier_id: string | null; qty: string | null; cost: number; available: "yes" | "no"; order_date: string | null; expected_date: string | null; received: boolean }[] };
function parseLines(fd: FormData): Lines | null {
  try {
    const j = (k: string) => { const v = JSON.parse(str(fd, k) || "[]"); return Array.isArray(v) ? v.slice(0, 50) : []; };
    const t = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
    const d = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : null);
    return {
      items: j("items_json").map((x) => ({ name: t(x.name, 200), spec: t(x.spec, 1000) || null, qty: Math.max(0.25, Math.round((Number(x.qty) || 1) * 4) / 4) })).filter((x) => x.name),
      prices: j("prices_json").map((x) => ({ name: t(x.name, 200) || "سعر", price: Math.max(0, Number(x.price) || 0) })),
      fabrics: j("fabrics_json").map((x) => ({
        fabric_name: t(x.fabric_name, 200), supplier_id: /^[0-9a-f-]{36}$/.test(String(x.supplier_id ?? "")) ? String(x.supplier_id) : null, qty: t(x.qty, 60) || null,
        cost: Math.max(0, Number(x.cost) || 0), available: x.available === "no" ? "no" as const : "yes" as const,
        order_date: x.available === "no" ? d(x.order_date) : null, expected_date: x.available === "no" ? d(x.expected_date) : null, received: x.available === "no" && !!x.received,
      })).filter((x) => x.fabric_name),
    };
  } catch { return null; }
}

/** Replace the order's option items, price lines and fabrics. */
async function saveLines(sb: Awaited<ReturnType<typeof db>>, orderId: string, l: Lines) {
  await sb.from("kh_order_items").delete().eq("order_id", orderId);
  const rows = [
    ...l.items.map((x, i) => ({ order_id: orderId, kind: "item", name: x.name, spec: x.spec, qty: x.qty, price: 0, sort: i })),
    ...l.prices.map((x, i) => ({ order_id: orderId, kind: "price", name: x.name, spec: null, qty: 1, price: x.price, sort: i })),
  ];
  if (rows.length) await sb.from("kh_order_items").insert(rows);
  await sb.from("kh_order_fabrics").delete().eq("order_id", orderId);
  if (l.fabrics.length) await sb.from("kh_order_fabrics").insert(l.fabrics.map((f, i) => ({ ...f, order_id: orderId, sort: i })));
  else await sb.from("kh_orders").update({ fabric_name: null, fabric_supplier_id: null, fabric_cost: 0, fabric_available: null, fabric_needed: "none", fabric_order_date: null, fabric_expected_date: null }).eq("id", orderId);
}

export async function createOrder(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("orders", "e");
  if (!str(fd, "dealer_ref")) return { error: "اكتب رقم طلبية الزبون — هو الرقم المعتمد بكل المعاملات", field: "dealer_ref" };
  if (!str(fd, "statement")) return fail("اكتب البيان الرئيسي");
  if (!(num(fd, "sale_price") >= 0)) return fail("سعر البيع غير صحيح");
  const lines = parseLines(fd);
  if (!lines) return fail("في مشكلة ببيانات البنود أو القماش");
  const cust = await resolveCustomer(fd);
  if (cust.error) return fail(cust.error === "اكتب اسم العميل" ? "اكتب اسم الوسيط" : cust.error);
  const sb = await db();
  const f = managerOnly(orderFields(fd), me.role);
  if (me.role !== "gm") f.due_date = addDays(f.order_date ?? today(), 21);
  const { data: o, error } = await sb.from("kh_orders").insert({ ...f, customer_id: cust.id, created_by: me.id }).select("id, code").single();
  if (error || !o) return fail();
  await saveLines(sb, o.id, lines);
  const dep = num(fd, "deposit");
  if (dep > 0) {
    await sb.from("kh_payments").insert({
      order_id: o.id, customer_id: cust.id, amount: dep, method: str(fd, "deposit_method") || "cash",
      cheque_status: str(fd, "deposit_method") === "cheque" ? "pending" : null, note: "عربون", created_by: me.id,
    });
  }
  refresh();
  // بعد الحفظ: صفحة طلبية جديدة فاضية مباشرة (مع رسالة بالطلبية اللي انحفظت)
  redirect(`/orders/new?saved=${o.id}`);
}

/** Full edit (e.g. the customer changed the order). The reason is written to the order log; changed carpenter/cutter details go back to their print basket. */
export async function updateOrder(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("orders", "e");
  const id = str(fd, "id");
  if (!str(fd, "statement")) return fail("اكتب البيان الرئيسي");
  const lines = parseLines(fd);
  if (!lines) return fail("في مشكلة ببيانات البنود أو القماش");
  const sb = await db();
  const { data: cur } = await sb.from("kh_orders").select("customer_id, approved").eq("id", id).maybeSingle();
  if (!cur) return fail("الطلبية غير موجودة");
  // المدير وهو بيترجم ويكمّل طلبية لسا ما انوافق عليها: السبب مش إجباري
  const translating = me.role === "gm" && !cur.approved;
  if (!str(fd, "reason") && !translating) return fail("اكتب سبب التعديل — بيتسجّل وبيروح للمدير للموافقة");
  // الوسيط: لو تغيّر الاسم بنربط الطلبية بالوسيط الجديد
  const cust = await resolveCustomer(fd);
  if (cust.error) return fail("اكتب اسم الوسيط");
  if (cust.id && str(fd, "phone")) await sb.from("kh_customers").update({ phone: str(fd, "phone") }).eq("id", cust.id);
  const f = managerOnly(orderFields(fd), me.role);
  const reason = str(fd, "reason") || "ترجمة الطلبية وإكمال تفاصيل النجار والقصيص";
  // السجل بينكتب قبل التعديل عشان تنحفظ القيم القديمة (للإرجاع إذا المدير رفض)
  const { data: ed } = await sb.from("kh_order_edits").insert({ order_id: id, reason, by_name: me.name, by_role: me.role, ...(me.role === "gm" ? { status: "ok", decided_by: me.name, decided_at: new Date().toISOString() } : {}) }).select("id").single();
  const { error } = await sb.from("kh_orders").update({ ...f, customer_id: cust.id ?? cur.customer_id }).eq("id", id);
  if (error) return fail();
  await saveLines(sb, id, lines);
  if (ed) await sb.rpc("kh_edit_done", { p_edit: ed.id });
  await sb.from("kh_order_log").insert({ order_id: id, staff_name: me.name, text: `✎ تعديل على الطلبية — ${reason}` });
  // «حفظ الترجمة والموافقة» من المدير: الطلبية بتنزل للمنجرة بنفس الخطوة
  if (translating && str(fd, "approve") === "1") await sb.rpc("kh_approve_order", { p_order: id, p_ok: true, p_note: null });
  refresh(id); revalidatePath("/", "layout");
  redirect(`/orders/${id}?edited=1`);
}

/** Notes can be changed at any time after the order is saved. */
export async function saveNotes(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("orders", "e");
  if (me.role !== "gm") return fail("ملاحظات الطلبية للمدير بس");
  const id = str(fd, "id");
  const sb = await db();
  const { error } = await sb.from("kh_orders").update({ notes: orNull(str(fd, "notes")) }).eq("id", id);
  if (error) return fail();
  await sb.from("kh_order_log").insert({ order_id: id, staff_name: (await getMe())?.name ?? "", text: "📝 تعديل ملاحظات الطلبية" });
  refresh(id);
  return { ok: "انحفظت الملاحظات" };
}

/** «واقفة»: stop the order with a reason, or put it back to work. */
export async function holdOrder(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("orders", "e");
  const id = str(fd, "id");
  const on = str(fd, "on") === "1";
  if (on && !str(fd, "reason")) return fail("اكتب سبب التوقف");
  const sb = await db();
  const { error } = await sb.from("kh_orders").update(on
    ? { on_hold: true, hold_reason: str(fd, "reason"), hold_at: new Date().toISOString(), hold_by: me.name }
    : { on_hold: false, hold_reason: null, hold_at: null, hold_by: null }).eq("id", id);
  if (error) return fail();
  refresh(id);
  return { ok: on ? "الطلبية صارت واقفة" : "رجعت الطلبية للشغل" };
}

/** Manager marks support notes on an order as seen. */
export async function seeNotes(fd: FormData) {
  const me = await guard("orders", "e");
  const sb = await db();
  const id = str(fd, "id");
  await sb.from("kh_order_notes").update({ seen_at: new Date().toISOString(), seen_by: me.name }).eq("order_id", id).is("seen_at", null);
  refresh(id);
  revalidatePath("/", "layout");
}

/** Mark carpenter / cutter orders as printed (they leave the print basket). */
export async function markPrinted(ids: string[], kind: "carp" | "cut", printed: boolean): Promise<FS> {
  await guard("orders", "e");
  if (!ids.length) return fail("اختر طلبيات");
  const sb = await db();
  const col = kind === "carp" ? "carp_printed_at" : "cut_printed_at";
  const { error } = await sb.from("kh_orders").update({ [col]: printed ? new Date().toISOString() : null }).in("id", ids);
  if (error) return fail();
  refresh();
  return { ok: printed ? "انتقلت للمطبوعة" : "رجعت لسلة الطباعة" };
}

/** إرسال طلبية لسلة النجار/القصيص (= دخلت نجارة/قص وبتنزل بمهامهم اليومية) أو شيلها منها (= مش جاهزة). الربط بقاعدة البيانات. */
export async function toggleBasket(ids: string[], kind: "carp" | "cut", on: boolean): Promise<FS> {
  await guard("orders", "e");
  if (!ids.length) return fail("اختر طلبيات");
  const sb = await db();
  const col = kind === "carp" ? "carp_sent_at" : "cut_sent_at";
  const { error } = await sb.from("kh_orders").update({ [col]: on ? new Date().toISOString() : null }).in("id", ids);
  if (error?.message.includes("IN_SHIPMENT")) return fail(SHIP_LOCK);
  if (error) return fail(error.message.includes("FABRIC_NOT_ARRIVED") ? "قماش الطلبية لسا ما وصل — طلبية القصيص بتنبعت بس بعد وصول القماش" : undefined);
  refresh();
  revalidatePath("/production/tasks");
  return { ok: on ? (kind === "carp" ? "دخلت نجارة — نزلت بمهام النجار وسلة طباعته" : "دخلت قص — نزلت بمهام القصيص وسلة طباعته") : "انشالت من السلة — رجعت مش جاهزة" };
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

/* ---------- order-centre actions (dashboard): stage, departments, priority, postpone, note ---------- */

/** Moving an order to a stage sets the Excel columns that define that stage. */
const STAGE_FLAGS: Record<string, Record<string, string | boolean>> = {
  new: { wood_ready: "none", fabric_ready: "none", mfg_ready: "none", loaded: "none", sold: "none", cancelled: false },
  fabric_wait: { fabric_needed: "yes", fabric_received: "no", mfg_ready: "none", loaded: "none", sold: "none", cancelled: false },
  production: { mfg_ready: "none", loaded: "none", sold: "none", cancelled: false },
  ready: { mfg_ready: "yes", loaded: "none", sold: "none", cancelled: false },
  loaded: { mfg_ready: "yes", loaded: "yes", sold: "none", cancelled: false },
  sold: { mfg_ready: "yes", loaded: "yes", sold: "yes", cancelled: false },
  cancelled: { cancelled: true },
};

export async function moveStage(ids: string[], stage: string): Promise<FS> {
  await guard("orders", "e");
  const flags = STAGE_FLAGS[stage];
  if (!flags || !ids.length) return fail();
  const sb = await db();
  for (const id of ids) {
    const upd: Record<string, string | boolean> = { ...flags };
    if (["production", "ready", "loaded", "sold"].includes(stage)) {
      const { data } = await sb.from("kh_orders").select("fabric_needed, fabric_received").eq("id", id).maybeSingle();
      if (data && !["yes", "exist"].includes(data.fabric_received)) upd.fabric_received = data.fabric_needed === "none" || data.fabric_needed === "no" ? "exist" : "yes";
    }
    if (stage === "ready" || stage === "loaded" || stage === "sold") {
      await sb.from("kh_order_depts").update({ progress: 100 }).eq("order_id", id);
    }
    const { error } = await sb.from("kh_orders").update(upd).eq("id", id);
    if (error) return fail();
  }
  refresh();
  return { ok: `تم نقل ${ids.length} طلبية` };
}

export async function assignDepts(ids: string[], depts: string[]): Promise<FS> {
  await guard("orders", "e");
  const ok = depts.filter((d) => DEPTS.some((x) => x.key === d));
  if (!ids.length || !ok.length) return fail("اختر قسماً واحداً على الأقل");
  const me = await getMe();
  const sb = await db();
  const rows = ids.flatMap((id) => ok.map((d) => ({ order_id: id, dept: d, progress: 0 })));
  const { error } = await sb.from("kh_order_depts").upsert(rows, { onConflict: "order_id,dept", ignoreDuplicates: true });
  if (error) return fail();
  await sb.from("kh_order_log").insert(ids.map((id) => ({ order_id: id, staff_name: me?.name, text: "وُزّعت على: " + ok.map((d) => DEPTS.find((x) => x.key === d)!.label).join("، ") })));
  refresh();
  return { ok: "تم التوزيع على الأقسام" };
}

export async function bulkUpdate(ids: string[], field: "priority" | "due_date", value: string): Promise<FS> {
  await guard("orders", "e");
  if (!ids.length || !value) return fail();
  if (field === "priority" && !["n", "h", "u"].includes(value)) return fail();
  const sb = await db();
  const { error } = await sb.from("kh_orders").update({ [field]: value }).in("id", ids);
  if (error) return fail();
  refresh();
  return { ok: "تم الحفظ" };
}

export async function bulkNote(ids: string[], text: string): Promise<FS> {
  const me = await guard("orders", "e");
  if (!ids.length || !text.trim()) return fail("اكتب الملاحظة");
  const sb = await db();
  const { error } = await sb.from("kh_order_log").insert(ids.map((id) => ({ order_id: id, staff_name: me.name, text: text.trim() })));
  if (error) return fail();
  refresh();
  return { ok: "أُضيفت الملاحظة" };
}

/** Department progress (production supervisors). Completing departments flips the Excel ready columns. */
export async function setDept(orderId: string, dept: string, progress: number): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "prod") || canEdit(me, "orders"))) return fail("لا تملك صلاحية");
  const sb = await db();
  const { error } = await sb.rpc("kh_set_dept", { p_order: orderId, p_dept: dept, p_progress: Math.round(progress) });
  if (error) return fail();
  revalidatePath("/production", "layout");
  refresh(orderId);
  return { ok: "تم" };
}

export async function removeDept(fd: FormData) {
  await guard("orders", "e");
  const sb = await db();
  await sb.from("kh_order_depts").delete().eq("order_id", str(fd, "id")).eq("dept", str(fd, "dept"));
  refresh(str(fd, "id"));
}

export async function addDept(fd: FormData) {
  await guard("orders", "e");
  const d = str(fd, "dept");
  if (!DEPTS.some((x) => x.key === d)) return;
  const sb = await db();
  await sb.from("kh_order_depts").upsert({ order_id: str(fd, "id"), dept: d, progress: 0 }, { onConflict: "order_id,dept", ignoreDuplicates: true });
  refresh(str(fd, "id"));
}

/** Manager decisions: approve / reject a request (discount, purchase, leave). */
export async function decide(id: string, ok: boolean): Promise<FS> {
  await guard("dash", "m");
  const sb = await db();
  const { error } = await sb.rpc("kh_decide", { p_id: id, p_ok: ok });
  if (error) return fail();
  revalidatePath("/", "layout");
  return { ok: ok ? "تم الاعتماد" : "تم الرفض" };
}

/** انبعت طلب القماش للمورد (واتساب): بيصير «تم الطلب — بالطريق». */
export async function markFabricsOrdered(ids: string[]): Promise<FS> {
  await guard("orders", "e");
  if (!ids.length) return fail();
  const sb = await db();
  const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  const { error } = await sb.from("kh_order_fabrics").update({ order_date: t }).in("id", ids).is("order_date", null).eq("received", false);
  if (error) return fail();
  refresh();
  revalidatePath("/orders/fabric");
  return { ok: "انطلب القماش — صار بالطريق" };
}

/** Fabric orders: mark ordered from the supplier, set the expected arrival, or mark arrived. */
export async function fabricStep(fd: FormData) {
  await guard("orders", "e");
  const fid = str(fd, "fid"), step = str(fd, "step");
  const sb = await db();
  const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  if (step === "ordered") await sb.from("kh_order_fabrics").update({ order_date: t, ...(str(fd, "expected") ? { expected_date: str(fd, "expected") } : {}) }).eq("id", fid);
  if (step === "expected") await sb.from("kh_order_fabrics").update({ expected_date: orNull(str(fd, "expected")) }).eq("id", fid);
  const cost = str(fd, "cost") === "" ? null : Math.max(0, Number(str(fd, "cost")) || 0);
  if (step === "received") await sb.from("kh_order_fabrics").update({ received: true, ...(cost != null ? { cost } : {}) }).eq("id", fid);
  if (step === "cost" && cost != null) await sb.from("kh_order_fabrics").update({ cost }).eq("id", fid);
  if (step === "undo") await sb.from("kh_order_fabrics").update({ received: false }).eq("id", fid);
  const { data } = await sb.from("kh_order_fabrics").select("order_id").eq("id", fid).maybeSingle();
  refresh(data?.order_id);
}

/** ملاحظة على الطلبية بتوصل للدعم الفني والمدير (مثلاً من أمين المخزن). ما بتكشف سجل الملاحظات. */
export async function sendOrderNote(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "orders") || canEdit(me, "inv") || canEdit(me, "inv2") || canEdit(me, "support"))) return fail("ما عندك صلاحية");
  const body = str(fd, "body"), id = str(fd, "id");
  if (!body) return fail("اكتب الملاحظة");
  const sb = await db();
  const { error } = await sb.from("kh_order_notes").insert({ order_id: id, body: body.slice(0, 2000), by_name: me.name, by_role: me.role });
  if (error) return fail();
  revalidatePath("/dash", "layout"); revalidatePath("/support", "layout");
  return { ok: "انبعتت الملاحظة للدعم الفني والمدير" };
}

/** موافقة المدير على طلبية جديدة أو رفضها. */
export async function approveOrder(fd: FormData) {
  await guard("orders", "v");
  const sb = await db();
  await sb.rpc("kh_approve_order", { p_order: str(fd, "id"), p_ok: str(fd, "ok") === "1", p_note: str(fd, "note") || null });
  refresh(str(fd, "id")); revalidatePath("/", "layout");
}

/** موافقة المدير على تعديل. */
export async function decideEdit(fd: FormData) {
  await guard("orders", "v");
  const sb = await db();
  await sb.rpc("kh_decide_edit", { p_edit: str(fd, "edit"), p_ok: str(fd, "ok") === "1", p_note: str(fd, "note") || null });
  refresh(str(fd, "id")); revalidatePath("/", "layout");
}

/** هل رقم طلبية الزبون مسجّل لطلبية ثانية؟ */
export async function checkDealerRef(ref: string, exclude?: string): Promise<{ id: string; code: string | null; statement: string | null; cancelled: boolean; order_date: string | null }[]> {
  await guard("orders", "v");
  const t = ref.trim();
  if (!t) return [];
  const sb = await db();
  let q = sb.from("kh_orders_v").select("id, code, statement, cancelled, order_date").ilike("dealer_ref", t.replace(/[%_]/g, "\\$&")).limit(5);
  if (exclude) q = q.neq("id", exclude);
  const { data } = await q;
  return (data ?? []) as { id: string; code: string | null; statement: string | null; cancelled: boolean; order_date: string | null }[];
}
