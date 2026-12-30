"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);
const orNull = (v: string) => (v === "" ? null : v);
const refresh = () => { revalidatePath("/finance", "layout"); revalidatePath("/customers", "layout"); revalidatePath("/orders", "layout"); revalidatePath("/dash", "layout"); };

export async function addExpense(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("fin", "e");
  if (!str(fd, "description") || !(num(fd, "amount") > 0)) return { error: "اكتب البيان والمبلغ" };
  const sb = await db();
  const { error } = await sb.from("kh_expenses").insert({ spent_on: str(fd, "spent_on") || undefined, category: str(fd, "category") || "other", description: str(fd, "description"), amount: num(fd, "amount"), method: str(fd, "method") || "cash", created_by: me.id });
  if (error) return { error: "ما قدرت أضيف المصروف" };
  refresh();
  return { ok: "أُضيف المصروف" };
}
export async function deleteExpense(fd: FormData) {
  await guard("fin", "e");
  const sb = await db();
  await sb.from("kh_expenses").delete().eq("id", str(fd, "id"));
  refresh();
}

export async function addPurchase(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("fin", "e");
  if (!str(fd, "description")) return { error: "اكتب بيان المشتريات" };
  const amount = num(fd, "amount"), paid = num(fd, "paid");
  if (!(amount >= 0) || paid < 0 || paid > amount) return { error: "المبلغ أو المدفوع غير صحيح" };
  const sb = await db();
  const { error } = await sb.from("kh_purchases").insert({
    bought_on: str(fd, "bought_on") || undefined, supplier_id: orNull(str(fd, "supplier_id")), kind: str(fd, "kind") || "other",
    description: str(fd, "description"), amount, paid, order_id: orNull(str(fd, "order_id")), created_by: me.id,
  });
  if (error) return { error: "ما قدرت أضيف المشتريات" };
  refresh();
  return { ok: "سُجّلت فاتورة المشتريات" };
}
export async function payPurchase(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const sb = await db();
  const { data: p } = await sb.from("kh_purchases").select("amount, paid").eq("id", str(fd, "id")).maybeSingle();
  if (!p) return { error: "غير موجودة" };
  const add = num(fd, "add");
  if (!(add > 0) || Number(p.paid) + add > Number(p.amount) + 0.01) return { error: "المبلغ أكبر من المتبقي" };
  const { error } = await sb.from("kh_purchases").update({ paid: Number(p.paid) + add }).eq("id", str(fd, "id"));
  if (error) return { error: "ما قدرت أسجل الدفعة" };
  refresh();
  return { ok: "سُجّلت الدفعة للمورد" };
}

export async function addSupplier(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم المورد" };
  const sb = await db();
  const { error } = await sb.from("kh_suppliers").insert({ name: str(fd, "name"), phone: orNull(str(fd, "phone")), whatsapp: orNull(str(fd, "whatsapp")), kind: str(fd, "kind") || "other", address: orNull(str(fd, "address")), notes: orNull(str(fd, "notes")) });
  if (error) return { error: "ما قدرت أضيف المورد" };
  refresh();
  return { ok: "أُضيف المورد" };
}
export async function updateSupplier(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم المورد" };
  const sb = await db();
  const { error } = await sb.from("kh_suppliers").update({ name: str(fd, "name"), phone: orNull(str(fd, "phone")), whatsapp: orNull(str(fd, "whatsapp")), kind: str(fd, "kind") || "other", address: orNull(str(fd, "address")), notes: orNull(str(fd, "notes")) }).eq("id", str(fd, "id"));
  if (error) return { error: "ما قدرت أحفظ التعديل" };
  refresh();
  return { ok: "انحفظت بيانات المورد" };
}
export async function toggleSupplier(fd: FormData) {
  await guard("fin", "e");
  const sb = await db();
  await sb.from("kh_suppliers").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  refresh();
}

export async function setChequeStatus(fd: FormData) {
  await guard("fin", "e");
  const st = str(fd, "status");
  if (!["pending", "deposited", "cleared", "bounced"].includes(st)) return;
  const sb = await db();
  await sb.from("kh_payments").update({ cheque_status: st }).eq("id", str(fd, "id"));
  refresh();
}

export async function deletePayment(fd: FormData) {
  await guard("fin", "m");
  const sb = await db();
  await sb.from("kh_payments").delete().eq("id", str(fd, "id"));
  refresh();
}

/** تعديل سعر / كمية / تاريخ طلب قماش من كشف حساب المورد. بيتسجّل بسجل الطلبية. */
export async function setFabricLine(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("fin", "e");
  const id = str(fd, "id");
  const cost = num(fd, "cost");
  if (!(cost >= 0)) return { error: "السعر غير صحيح" };
  const date = str(fd, "order_date");
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "التاريخ غير صحيح" };
  const sb = await db();
  const { data: cur } = await sb.from("kh_order_fabrics").select("order_id, fabric_name, cost, qty, order_date").eq("id", id).maybeSingle();
  if (!cur) return { error: "السطر غير موجود" };
  const upd = { cost, qty: orNull(str(fd, "qty").slice(0, 60)), ...(date ? { order_date: date } : {}) };
  const { error } = await sb.from("kh_order_fabrics").update(upd).eq("id", id);
  if (error) return { error: "ما قدرت أحفظ" };
  const changes = [
    Number(cur.cost) !== cost ? `السعر ${Number(cur.cost)} ← ${cost} ₪` : "",
    (cur.qty ?? "") !== (upd.qty ?? "") ? `الكمية ${cur.qty ?? "—"} ← ${upd.qty ?? "—"}` : "",
    date && date !== cur.order_date ? `تاريخ الطلب ← ${date}` : "",
  ].filter(Boolean).join("، ");
  if (changes) await sb.from("kh_order_log").insert({ order_id: cur.order_id, staff_name: me.name, text: `🧵 تعديل قماش «${cur.fabric_name}» من كشف المورد — ${changes}` });
  refresh();
  return { ok: "انحفظ" };
}
export async function saveFabricLine(fd: FormData) { await setFabricLine({}, fd); }
