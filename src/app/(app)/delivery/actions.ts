"use server";

import { revalidatePath } from "next/cache";
import { canEdit, getMe } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
/** "YYYY-MM-DDTHH:mm" typed in Palestine time → ISO timestamp. */
function jerusalemToIso(v: string): string {
  const asUtc = new Date(v + ":00Z");
  const off = new Date(asUtc.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" })).getTime() - new Date(asUtc.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  return new Date(asUtc.getTime() - off).toISOString();
}
const refresh = () => ["/delivery", "/production", "/inside", "/orders", "/customers", "/dash"].forEach((p) => revalidatePath(p, "layout"));

/** New shipment: transfer (company → inside warehouse) or delivery (inside warehouse → customers), with a transport price per order. */
export async function createShipment(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  const kind = str(fd, "kind") === "delivery" ? "delivery" : "transfer";
  const ok = me && (kind === "transfer" ? canEdit(me, "deliv") || canEdit(me, "inv") : canEdit(me, "deliv") || canEdit(me, "inv2"));
  if (!me || !ok) return { error: "لا تملك صلاحية" };
  const orders = fd.getAll("order").map(String).filter(Boolean);
  if (!orders.length) return { error: "اختر طلبية واحدة على الأقل" };
  let drivers: { name: string; phone: string; cost: number }[] = [];
  try { drivers = (JSON.parse(str(fd, "drivers") || "[]") as { name: string; phone?: string; cost?: string }[]).map((d) => ({ name: (d.name ?? "").trim(), phone: (d.phone ?? "").trim(), cost: Math.max(0, Number(d.cost) || 0) })).filter((d) => d.name); } catch { /* */ }
  if (!drivers.length) return { error: "اكتب اسم السائق" };
  const totalCost = drivers.reduce((a, d) => a + d.cost, 0);
  const sb = await db();
  const depart = str(fd, "depart_at");
  const { data, error } = await sb.from("kh_shipments").insert({
    kind, driver_name: drivers[0].name, driver_phone: drivers[0].phone || null, driver2_name: drivers[1]?.name ?? null, vehicle: null,
    depart_at: depart ? jerusalemToIso(depart) : null, note: str(fd, "note") || null, created_by: me.id, total_cost: totalCost,
    to_inside: kind === "transfer" ? str(fd, "to_inside") !== "0" : true,
  }).select("id").single();
  if (error || !data) return { error: "ما قدرت أنشئ النقلة" };
  await sb.from("kh_shipment_drivers").insert(drivers.map((d, i) => ({ shipment_id: data.id, name: d.name, phone: d.phone || null, cost: d.cost, sort: i })));
  const { error: e2 } = await sb.from("kh_shipment_orders").insert(orders.map((o) => ({ shipment_id: data.id, order_id: o, transport_price: 0 })));
  if (e2) return { error: "انعملت النقلة بس ما قدرت أضيف الطلبيات" };
  refresh();
  return { ok: "انعملت النقلة — اطبع التيكت من القائمة" };
}

/** تعديل النقلة: قبل ما تطلع كل شي (الطلبيات والوجهة والسائقين والتكلفة)، وبعد ما تطلع السائقين والتكلفة والملاحظات بس. */
export async function updateShipment(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "deliv") || canEdit(me, "inv") || canEdit(me, "inv2"))) return { error: "لا تملك صلاحية" };
  const id = str(fd, "id");
  const sb = await db();
  const { data: sh } = await sb.from("kh_shipments").select("id, kind, status").eq("id", id).maybeSingle();
  if (!sh) return { error: "النقلة مش موجودة" };
  if (sh.status === "received") return { error: "النقلة استلمت — ما بتتعدّل" };
  let drivers: { name: string; phone: string; cost: number }[] = [];
  try { drivers = (JSON.parse(str(fd, "drivers") || "[]") as { name: string; phone?: string; cost?: string }[]).map((d) => ({ name: (d.name ?? "").trim(), phone: (d.phone ?? "").trim(), cost: Math.max(0, Number(d.cost) || 0) })).filter((d) => d.name); } catch { /* */ }
  if (!drivers.length) return { error: "اكتب اسم السائق" };
  const orders = [...new Set(fd.getAll("order").map(String).filter(Boolean))];
  if (sh.status === "plan" && !orders.length) return { error: "اختر طلبية واحدة على الأقل" };
  // السائقين أول، وبعدها النقلة نفسها عشان قيد تكلفة النقل يتحدّث
  await sb.from("kh_shipment_drivers").delete().eq("shipment_id", id);
  await sb.from("kh_shipment_drivers").insert(drivers.map((d, i) => ({ shipment_id: id, name: d.name, phone: d.phone || null, cost: d.cost, sort: i })));
  if (sh.status === "plan") {
    const { data: cur } = await sb.from("kh_shipment_orders").select("order_id").eq("shipment_id", id);
    const had = new Set((cur ?? []).map((x) => x.order_id));
    const drop = [...had].filter((o) => !orders.includes(o)), add = orders.filter((o) => !had.has(o));
    if (drop.length) await sb.from("kh_shipment_orders").delete().eq("shipment_id", id).in("order_id", drop);
    if (add.length) { const { error } = await sb.from("kh_shipment_orders").insert(add.map((o) => ({ shipment_id: id, order_id: o, transport_price: 0 }))); if (error) return { error: "ما قدرت أضيف الطلبيات" }; }
  }
  const upd: Record<string, unknown> = { driver_name: drivers[0].name, driver_phone: drivers[0].phone || null, driver2_name: drivers[1]?.name ?? null, note: str(fd, "note") || null, total_cost: drivers.reduce((a, d) => a + d.cost, 0) };
  if (sh.status === "plan" && sh.kind === "transfer") upd.to_inside = str(fd, "to_inside") !== "0";
  const { error } = await sb.from("kh_shipments").update(upd).eq("id", id);
  if (error) return { error: "ما قدرت أحفظ التعديل" };
  refresh();
  return { ok: "انحفظ تعديل النقلة" };
}

export async function shipStatus(fd: FormData) {
  const me = await getMe();
  if (!me) return;
  const sb = await db();
  await sb.rpc("kh_ship_status", { p_ship: str(fd, "id"), p_status: str(fd, "status") });
  refresh();
}

export async function deleteShipment(fd: FormData) {
  const me = await getMe();
  if (!me || !(canEdit(me, "deliv") || canEdit(me, "inv") || canEdit(me, "inv2"))) return;
  const sb = await db();
  await sb.from("kh_shipments").delete().eq("id", str(fd, "id")).eq("status", "plan");
  refresh();
}

export async function setAppointment(fd: FormData) {
  const me = await getMe();
  if (!me || !(canEdit(me, "inv2") || canEdit(me, "deliv"))) return;
  const sb = await db();
  await sb.rpc("kh_set_appt", { p_order: str(fd, "id"), p_appt: str(fd, "appt") || null });
  refresh();
}

/** إرجاع طلبية من نقلة توصيل (أمين مخزن الداخل أو المدير العام). */
export async function returnOrder(orderId: string, shipId: string, reason: string, dest: string, details: string, reasonText = ""): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "inv2") || me.role === "gm")) return { error: "الإرجاع لأمين مخزن الداخل أو المدير العام" };
  if (reason === "other" && !reasonText.trim()) return { error: "اكتب شو السبب" };
  const sb = await db();
  const { error } = await sb.rpc("kh_return_order", { p_order: orderId, p_ship: shipId, p_reason: reason, p_dest: dest, p_details: details.slice(0, 2000), p_reason_text: reasonText.trim().slice(0, 300) });
  if (error) return { error: error.message.includes("forbidden") ? "لا تملك صلاحية" : error.message.includes("REASON_REQUIRED") ? "اكتب شو السبب" : "ما قدرت أسجّل الإرجاع" };
  refresh();
  return { ok: "انسجّل الإرجاع" };
}

/** المرتجع للمنجرة وصل المنجرة. */
export async function returnArrived(fd: FormData) {
  const me = await getMe();
  if (!me) return;
  const sb = await db();
  await sb.rpc("kh_return_arrived", { p_order: str(fd, "id") });
  refresh();
}

const COORD_ERR: Record<string, string> = {
  BAD_DATE: "ما بتقدر تختار تاريخ قبل اليوم", NO_DRIVER: "اكتب اسم السائق", BAD_PHONE: "هاتف السائق لازم يكون 10 أرقام بالزبط (مثلاً 0501234567)",
  BAD_TIME: "وقت النهاية لازم يكون بعد وقت البداية", BAD_PRICE: "سعر النقل غير صحيح", NOT_READY: "الطلبية مش بمخزن الداخل", ALREADY_OUT: "الطلبية طالعة بنقلة توصيل", forbidden: "لا تملك صلاحية",
};
const coordField: Record<string, string> = { BAD_DATE: "appt_date", NO_DRIVER: "driver_name", BAD_PHONE: "driver_phone", BAD_TIME: "time_to", BAD_PRICE: "price" };

/** تنسيق توصيل طلبية للزبون (أمين مخزن الداخل أو المدير العام). */
export async function saveCoord(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "inv2") || me.role === "gm")) return { error: "لا تملك صلاحية" };
  const sb = await db();
  const { error } = await sb.rpc("kh_coord_save", {
    p_order: str(fd, "order_id"), p_date: str(fd, "appt_date") || null, p_from: str(fd, "time_from") || null, p_to: str(fd, "time_to") || null,
    p_driver: str(fd, "driver_name"), p_phone: str(fd, "driver_phone"), p_price: Number(str(fd, "price") || "0"), p_notes: str(fd, "notes").slice(0, 1000),
  });
  if (error) { const k = Object.keys(COORD_ERR).find((x) => error.message.includes(x)); return { error: k ? COORD_ERR[k] : "ما قدرت أحفظ التنسيق", field: k ? coordField[k] : undefined }; }
  refresh();
  return { ok: "انحفظ التنسيق وانبعت للمدير" };
}

/** تم تسليم طلبية للزبون. */
export async function orderDelivered(orderId: string): Promise<FS> {
  const me = await getMe();
  if (!me) return { error: "انتهت الجلسة" };
  const sb = await db();
  const { error } = await sb.rpc("kh_order_delivered", { p_order: orderId });
  if (error) return { error: error.message.includes("forbidden") ? "لا تملك صلاحية" : error.message.includes("NOT_IN_DELIVERY") ? "الطلبية مش بنقلة توصيل" : "ما قدرت أسجّل التسليم" };
  refresh();
  return { ok: "تم التسليم" };
}
