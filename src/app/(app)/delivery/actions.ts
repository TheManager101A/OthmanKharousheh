"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);
const refresh = () => { revalidatePath("/delivery", "layout"); revalidatePath("/warehouse", "layout"); revalidatePath("/orders", "layout"); };

export async function createTrip(_p: FS, fd: FormData): Promise<FS> {
  await guard("deliv", "e");
  const orders = fd.getAll("order").map(String).filter(Boolean);
  if (!orders.length) return { error: "اختر طلبية واحدة على الأقل" };
  const sb = await db();
  const { data, error } = await sb.from("kh_trips").insert({ vehicle_id: orNull(str(fd, "vehicle_id")), trip_date: str(fd, "trip_date") || undefined, note: orNull(str(fd, "note")) }).select("id").single();
  if (error || !data) return { error: "ما قدرت أنشئ الرحلة" };
  await sb.from("kh_trip_orders").insert(orders.map((o) => ({ trip_id: data.id, order_id: o })));
  refresh();
  return { ok: "أُنشئت الرحلة" };
}

/** Departure marks every order on the trip as loaded (تحميل الطلبية = نعم). */
export async function setTripStatus(fd: FormData) {
  const me = await guard("deliv", "e");
  const id = str(fd, "id"), status = str(fd, "status");
  if (!["plan", "road", "done"].includes(status)) return;
  const sb = await db();
  await sb.from("kh_trips").update({ status }).eq("id", id);
  if (status === "road") {
    const { data } = await sb.from("kh_trip_orders").select("order_id").eq("trip_id", id);
    const ids = (data ?? []).map((x) => x.order_id);
    if (ids.length) await sb.from("kh_orders").update({ loaded: "yes" }).in("id", ids).neq("loaded", "yes");
  }
  if (status === "done") {
    const { data } = await sb.from("kh_trip_orders").select("order_id").eq("trip_id", id);
    for (const x of data ?? []) await sb.from("kh_order_log").insert({ order_id: x.order_id, staff_name: me.name, text: "تم التسليم للزبون (رحلة توصيل)" });
  }
  refresh();
}

export async function deleteTrip(fd: FormData) {
  await guard("deliv", "e");
  const sb = await db();
  await sb.from("kh_trips").delete().eq("id", str(fd, "id")).eq("status", "plan");
  refresh();
}

export async function addVehicle(_p: FS, fd: FormData): Promise<FS> {
  await guard("deliv", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم المركبة" };
  const sb = await db();
  const { error } = await sb.from("kh_vehicles").insert({ name: str(fd, "name"), plate: orNull(str(fd, "plate")), driver: orNull(str(fd, "driver")) });
  if (error) return { error: "ما قدرت أضيف المركبة" };
  refresh();
  return { ok: "أُضيفت المركبة" };
}

export async function toggleVehicle(fd: FormData) {
  await guard("deliv", "e");
  const sb = await db();
  await sb.from("kh_vehicles").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  refresh();
}
