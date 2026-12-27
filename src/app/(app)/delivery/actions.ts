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
  if (!str(fd, "driver_name")) return { error: kind === "transfer" ? "اكتب اسم السائق" : "اكتب اسم صاحب سيارة النقل" };
  const totalCost = kind === "transfer" ? Math.max(0, Number(str(fd, "total_cost")) || 0) : 0;
  const sb = await db();
  const depart = str(fd, "depart_at");
  const { data, error } = await sb.from("kh_shipments").insert({
    kind, driver_name: str(fd, "driver_name"), driver_phone: str(fd, "driver_phone") || null, vehicle: str(fd, "vehicle") || null,
    depart_at: depart ? jerusalemToIso(depart) : null, note: str(fd, "note") || null, created_by: me.id, total_cost: totalCost,
  }).select("id").single();
  if (error || !data) return { error: "ما قدرت أنشئ النقلة" };
  const { error: e2 } = await sb.from("kh_shipment_orders").insert(orders.map((o) => ({ shipment_id: data.id, order_id: o, transport_price: kind === "transfer" ? 0 : Number(fd.get(`price_${o}`) || 0) || 0 })));
  if (e2) return { error: "انعملت النقلة بس ما قدرت أضيف الطلبيات" };
  refresh();
  return { ok: "انعملت النقلة — اطبع التيكت من القائمة" };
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
