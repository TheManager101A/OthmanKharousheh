"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guard } from "@/lib/auth";
import { TICKET_STATUS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

export async function createTicket(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("support", "e");
  if (!str(fd, "title")) return { error: "اكتب عنوان المشكلة" };
  const sb = await db();
  let customer = orNull(str(fd, "customer_id"));
  const order = orNull(str(fd, "order_id"));
  if (!customer && order) {
    const { data } = await sb.from("kh_orders").select("customer_id").eq("id", order).maybeSingle();
    customer = data?.customer_id ?? null;
  }
  const { data, error } = await sb.from("kh_tickets").insert({
    title: str(fd, "title"), description: orNull(str(fd, "description")), category: str(fd, "category") || "other",
    priority: str(fd, "priority") || "n", customer_id: customer, order_id: order,
    assigned_to: orNull(str(fd, "assigned_to")) ?? me.id, created_by: me.id,
  }).select("id").single();
  if (error || !data) return { error: "ما قدرت أفتح التذكرة" };
  await sb.from("kh_ticket_updates").insert({ ticket_id: data.id, staff_name: me.name, text: "فُتحت التذكرة", new_status: "new" });
  if (order) await sb.from("kh_order_log").insert({ order_id: order, staff_name: me.name, text: `فُتحت تذكرة دعم: ${str(fd, "title")}` });
  revalidatePath("/support", "layout");
  redirect(`/support/${data.id}`);
}

export async function updateTicket(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("support", "e");
  const id = str(fd, "id");
  const text = str(fd, "text");
  const status = str(fd, "status");
  const assign = str(fd, "assigned_to");
  const sb = await db();
  const { data: cur } = await sb.from("kh_tickets").select("status, assigned_to, priority").eq("id", id).maybeSingle();
  if (!cur) return { error: "التذكرة غير موجودة" };
  const changes: Record<string, string | null> = {};
  if (status && status !== cur.status && status in TICKET_STATUS) changes.status = status;
  if (assign !== (cur.assigned_to ?? "")) changes.assigned_to = orNull(assign);
  if (str(fd, "priority") && str(fd, "priority") !== cur.priority) changes.priority = str(fd, "priority");
  if (!text && !Object.keys(changes).length) return { error: "اكتب شو صار أو غيّر الحالة" };
  if (Object.keys(changes).length) {
    const { error } = await sb.from("kh_tickets").update(changes).eq("id", id);
    if (error) return { error: "ما قدرت أحدّث التذكرة" };
  }
  const parts = [text, changes.status ? `الحالة ← ${TICKET_STATUS[changes.status].label}` : "", "assigned_to" in changes ? "تغيير المسؤول" : ""].filter(Boolean);
  await sb.from("kh_ticket_updates").insert({ ticket_id: id, staff_name: me.name, text: parts.join(" · "), new_status: changes.status ?? null });
  revalidatePath("/support", "layout");
  return { ok: "تم تسجيل المتابعة" };
}
