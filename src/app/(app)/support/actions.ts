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
  if (!str(fd, "title")) return { error: "اكتب المشكلة" };
  const sb = await db();
  const ext = str(fd, "mode") === "ext";
  if (ext && (!str(fd, "ext_name") || !str(fd, "ext_phone"))) return { error: "اكتب اسم الزبون ورقم هاتفه" };
  let customer = ext ? null : orNull(str(fd, "customer_id"));
  const order = ext ? null : orNull(str(fd, "order_id"));
  if (!ext && !order) return { error: "اختار الطلبية، أو اختار «طلبية مش موجودة بالنظام»" };
  if (!customer && order) {
    const { data } = await sb.from("kh_orders").select("customer_id").eq("id", order).maybeSingle();
    customer = data?.customer_id ?? null;
  }
  let inWarranty: string | null = null;
  const extDelivered = ext && /^\d{4}-\d{2}-\d{2}$/.test(str(fd, "ext_delivered")) ? str(fd, "ext_delivered") : null;
  if (extDelivered) {
    const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
    const end = new Date(extDelivered + "T12:00:00Z"); end.setUTCFullYear(end.getUTCFullYear() + 1);
    inWarranty = end.toISOString().slice(0, 10) >= t ? "yes" : "no";
  }
  if (order) {
    const { data: od } = await sb.from("kh_orders").select("delivered_at").eq("id", order).maybeSingle();
    const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
    if (!od?.delivered_at) inWarranty = "not_delivered";
    else {
      const end = new Date(od.delivered_at + "T12:00:00Z"); end.setUTCFullYear(end.getUTCFullYear() + 1);
      inWarranty = end.toISOString().slice(0, 10) >= t ? "yes" : "no";
    }
  }
  const { data, error } = await sb.from("kh_tickets").insert({
    item: orNull(str(fd, "item")), in_warranty: inWarranty,
    title: str(fd, "title"), description: orNull(str(fd, "description")), category: str(fd, "category") || "other",
    priority: str(fd, "priority") || "n", customer_id: customer, order_id: order,
    ext, ...(ext ? { ext_name: str(fd, "ext_name"), ext_phone: str(fd, "ext_phone"), ext_city: orNull(str(fd, "ext_city")), ext_address: orNull(str(fd, "ext_address")),
      ext_order_ref: orNull(str(fd, "ext_order_ref")), ext_statement: orNull(str(fd, "ext_statement")), ext_delivered: extDelivered } : {}),
    assigned_to: orNull(str(fd, "assigned_to")) ?? me.id, created_by: me.id,
  }).select("id").single();
  if (error || !data) return { error: "ما قدرت أسجّل طلبية الدعم" };
  await sb.from("kh_ticket_updates").insert({ ticket_id: data.id, staff_name: me.name, text: "قُدّمت طلبية الدعم الفني" + (ext ? " — لطلبية مش موجودة بالنظام" : "") + (inWarranty === "yes" ? " — ضمن الكفالة" : inWarranty === "no" ? " — خارج الكفالة" : ""), new_status: "new" });
  if (order) await sb.from("kh_order_log").insert({ order_id: order, staff_name: me.name, text: `طلبية دعم فني: ${str(fd, "title")}` });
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
  if (!cur) return { error: "الطلبية غير موجودة" };
  const changes: Record<string, string | null> = {};
  if (status && status !== cur.status && status in TICKET_STATUS) changes.status = status;
  if (assign !== (cur.assigned_to ?? "")) changes.assigned_to = orNull(assign);
  if (str(fd, "priority") && str(fd, "priority") !== cur.priority) changes.priority = str(fd, "priority");
  if (!text && !Object.keys(changes).length) return { error: "اكتب شو صار أو غيّر الحالة" };
  if (Object.keys(changes).length) {
    const { error } = await sb.from("kh_tickets").update(changes).eq("id", id);
    if (error) return { error: "ما قدرت أحدّث الطلبية" };
  }
  const parts = [text, changes.status ? `الحالة ← ${TICKET_STATUS[changes.status].label}` : "", "assigned_to" in changes ? "تغيير المسؤول" : ""].filter(Boolean);
  await sb.from("kh_ticket_updates").insert({ ticket_id: id, staff_name: me.name, text: parts.join(" · "), new_status: changes.status ?? null });
  revalidatePath("/support", "layout");
  return { ok: "تم تسجيل المتابعة" };
}

/** Support adds a note on an order (e.g. after a customer call). It shows to the manager on the order and the dashboard. */
export async function addSupportNote(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("support", "e");
  const body = String(fd.get("body") ?? "").trim();
  const order = String(fd.get("order_id") ?? "");
  if (!body) return { error: "اكتب الملاحظة" };
  const sb = await db();
  const { error } = await sb.from("kh_order_notes").insert({ order_id: order, body: body.slice(0, 2000), by_name: me.name, by_role: me.role });
  if (error) return { error: "ما قدرت أحفظ الملاحظة" };
  await sb.from("kh_order_log").insert({ order_id: order, staff_name: me.name, text: `🎧 ملاحظة من الدعم الفني: ${body.slice(0, 120)}` });
  revalidatePath("/support/board");
  revalidatePath("/dash", "layout");
  revalidatePath(`/orders/${order}`);
  return { ok: "انبعتت الملاحظة للمدير" };
}
