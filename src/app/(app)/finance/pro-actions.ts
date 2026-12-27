"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);
const json = <T,>(fd: FormData, k: string, def: T): T => { try { return JSON.parse(str(fd, k) || "null") ?? def; } catch { return def; } };
const refresh = () => { revalidatePath("/finance", "layout"); revalidatePath("/customers", "layout"); revalidatePath("/orders", "layout"); };
const ERR: Record<string, string> = {
  forbidden: "لا تملك صلاحية", bad_account: "اختار حساب فرعي صحيح", no_amount: "اكتب مبلغ نقدي أو شيك واحد على الأقل", no_lines: "أضف صنف واحد على الأقل بكمية وسعر",
  paid_gt: "المدفوع أكبر من مجموع الفاتورة", bad_state: "هالحركة ما بتنفع على الشيك بحالته الحالية", no_account: "اختار الحساب", no_due: "اختار تاريخ الاستحقاق الجديد",
  unbalanced: "القيد مش متوازن", not_found: "الشيك غير موجود",
};
const err = (m?: string) => { const k = Object.keys(ERR).find((x) => m?.includes(x)); return k ? ERR[k] : "ما قدرت أحفظ — جرّب مرة ثانية"; };

type ChqIn = { no: string; bank: string; due: string; amount: string };
const cleanCheques = (l: ChqIn[]) => l.filter((c) => Number(c.amount) > 0).map((c) => ({ no: c.no?.trim() ?? "", bank: c.bank?.trim() ?? "", due: c.due || "", amount: Number(c.amount) }));

/** سند قبض: نقدي و/أو شيكات من أي حساب. */
export async function saveReceipt(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const party = str(fd, "party");
  if (!party) return { error: "اختار الحساب اللي قبضت منه", field: "party" };
  const cheques = cleanCheques(json<ChqIn[]>(fd, "cheques", []));
  if (cheques.some((c) => !c.no || !c.due)) return { error: "كل شيك لازم يكون إله رقم وتاريخ استحقاق" };
  const sb = await db();
  const { data, error } = await sb.rpc("kh_receipt_voucher", { p_date: str(fd, "date") || null, p_desc: str(fd, "description") || null, p_party: party, p_box: orNull(str(fd, "box")), p_cash: Number(str(fd, "cash")) || 0, p_cheques: cheques });
  if (error) return { error: err(error.message) };
  refresh();
  if (data) redirect(`/finance/vouchers/${data}?created=1`);
  return { ok: "انسجّل سند القبض على حساب الزبون (نقدي و/أو شيكات) ✓ — الشيكات دخلت محفظة الشيكات", reset: Date.now() };
}

/** سند صرف: نقدي + شيكات صادرة + تجيير شيكات من المحفظة. */
export async function savePaymentVoucher(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const party = str(fd, "party");
  if (!party) return { error: "اختار الحساب اللي صرفتله", field: "party" };
  const cheques = cleanCheques(json<ChqIn[]>(fd, "cheques", []));
  if (cheques.some((c) => !c.no || !c.due)) return { error: "كل شيك صادر لازم يكون إله رقم وتاريخ استحقاق" };
  const endorse = json<string[]>(fd, "endorse", []);
  const sb = await db();
  const { data, error } = await sb.rpc("kh_payment_voucher", { p_date: str(fd, "date") || null, p_desc: str(fd, "description") || null, p_party: party, p_box: orNull(str(fd, "box")), p_cash: Number(str(fd, "cash")) || 0, p_cheques: cheques, p_endorse: endorse });
  if (error) return { error: err(error.message) };
  refresh();
  redirect(`/finance/vouchers/${data}?created=1`);
}

/** حركة على شيك (تحويل، تحصيل، تجيير، إرجاع، راجع، تغيير استحقاق) — كل حركة بسند قيد تلقائي. */
export async function chequeMove(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const sb = await db();
  // التجيير: لحساب مسجّل (اختار من القائمة) أو لأي اسم مش موجود بالنظام
  let account = orNull(str(fd, "account"));
  let holder: string | null = null;
  const h = str(fd, "holder");
  if (!account && h) {
    const code = h.match(/^(\d{2,12})\s*—/)?.[1];
    const { data: a } = code ? await sb.from("kh_accounts").select("id").eq("code", code).eq("is_group", false).maybeSingle() : { data: null };
    if (a) account = a.id; else holder = h;
  }
  const { error } = await sb.rpc("kh_cheque_move", { p_cheque: str(fd, "id"), p_kind: str(fd, "kind"), p_date: str(fd, "date") || null, p_account: account, p_note: orNull(str(fd, "note")), p_due: orNull(str(fd, "due")), p_holder: holder });
  if (error) return { error: err(error.message) };
  refresh();
  return { ok: "انسجّلت الحركة وانعمل قيدها ✓" };
}
export async function chequeMoveForm(fd: FormData) { await chequeMove({}, fd); }

type LineIn = { item_id?: string; description: string; qty: string; unit?: string; price: string; kind?: string };
const cleanLines = (l: LineIn[]) => l.filter((x) => x.description?.trim() && Number(x.qty) > 0).map((x) => ({ item_id: x.item_id || "", description: x.description.trim(), qty: Number(x.qty), unit: x.unit?.trim() ?? "", price: Number(x.price) || 0, kind: x.kind || "" }));

export async function saveSaleInvoice(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const lines = cleanLines(json<LineIn[]>(fd, "lines", []));
  if (!lines.length) return { error: ERR.no_lines };
  const sb = await db();
  const { data, error } = await sb.rpc("kh_save_sale", { p: { date: str(fd, "date"), customer_id: str(fd, "party"), description: str(fd, "description"), paid: Number(str(fd, "paid")) || 0, method: str(fd, "method") || "cash", notes: str(fd, "notes") }, p_lines: lines });
  if (error) return { error: err(error.message) };
  refresh();
  redirect(`/finance/invoices/sale/${data}?created=1`);
}

export async function savePurchaseInvoice(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const lines = cleanLines(json<LineIn[]>(fd, "lines", []));
  if (!lines.length) return { error: ERR.no_lines };
  const sb = await db();
  const { data, error } = await sb.rpc("kh_save_purchase", { p: { date: str(fd, "date"), supplier_id: str(fd, "party"), description: str(fd, "description"), paid: Number(str(fd, "paid")) || 0, kind: str(fd, "kind"), order_id: str(fd, "order_id") }, p_lines: lines });
  if (error) return { error: err(error.message) };
  refresh();
  redirect(`/finance/purchases/${data}?created=1`);
}

/** سند صرف مصاريف بأكثر من بند — كل بند حساب مصروف من الدليل. */
export async function saveExpenseVoucher(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const lines = json<{ account_id: string; amount: string; note?: string }[]>(fd, "lines", []).filter((l) => l.account_id && Number(l.amount) > 0).map((l) => ({ account_id: l.account_id, amount: Number(l.amount), note: l.note?.trim() ?? "" }));
  if (!lines.length) return { error: "أضف مصروف واحد على الأقل: الحساب والمبلغ" };
  const sb = await db();
  const { data, error } = await sb.rpc("kh_save_expense", { p: { date: str(fd, "date"), description: str(fd, "description"), method: str(fd, "method") || "cash" }, p_lines: lines });
  if (error) return { error: err(error.message) };
  refresh();
  redirect(`/finance/expenses/${data}?created=1`);
}

/** الأصناف */
function itemRow(fd: FormData) {
  return {
    name: str(fd, "name"), code: orNull(str(fd, "code")), unit: str(fd, "unit") || "قطعة", price: Number(str(fd, "price")) || 0, cost: Number(str(fd, "cost")) || 0,
    kind: ["sale", "purchase"].includes(str(fd, "kind")) ? str(fd, "kind") : "both", pur_kind: str(fd, "pur_kind") || "other", notes: orNull(str(fd, "notes")),
  };
}
export async function saveItem(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الصنف", field: "name" };
  const sb = await db();
  const id = str(fd, "id");
  const { error } = id ? await sb.from("kh_products").update(itemRow(fd)).eq("id", id) : await sb.from("kh_products").insert({ ...itemRow(fd), active: true, stock: 0 });
  if (error) return error.code === "23505" ? { error: "رمز الصنف مستخدم لصنف ثاني", field: "code" } : { error: "ما قدرت أحفظ الصنف" };
  refresh();
  return { ok: id ? "انحفظ الصنف" : "انضاف الصنف", reset: Date.now() };
}
export async function toggleItem(fd: FormData) {
  await guard("fin", "e");
  const sb = await db();
  await sb.from("kh_products").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  refresh();
}

/** زبون جديد من المالية (نفس جدول الوسطاء والزبائن) — حسابه بينعمل بالدليل لحاله. */
export async function addFinCustomer(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الزبون", field: "name" };
  const sb = await db();
  const { error } = await sb.from("kh_customers").insert({
    name: str(fd, "name"), phone: orNull(str(fd, "phone")), phone2: orNull(str(fd, "phone2")), city: orNull(str(fd, "city")), region: "w", address: orNull(str(fd, "address")), notes: orNull(str(fd, "notes")),
  });
  if (error) return { error: "ما قدرت أضيف الزبون" };
  refresh();
  return { ok: "انضاف الزبون وانفتحله حساب بدليل الحسابات ✓", reset: Date.now() };
}
