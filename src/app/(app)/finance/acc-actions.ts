"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** حساب جديد بدليل الحسابات، تحت حساب رئيسي. */
export async function addAccount(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const sb = await db();
  const parent = str(fd, "parent_id"), code = str(fd, "code"), name = str(fd, "name");
  if (!parent || !code || !name) return { error: "عبّي الحساب الرئيسي والرمز والاسم" };
  if (!/^\d{1,12}$/.test(code)) return { error: "رمز الحساب لازم يكون أرقام" };
  const { data: p } = await sb.from("kh_accounts").select("type, code, is_group").eq("id", parent).maybeSingle();
  if (!p || !p.is_group) return { error: "اختار حساب رئيسي" };
  if (!code.startsWith(p.code)) return { error: `رمز الحساب لازم يبلّش برمز الحساب الرئيسي (${p.code})` };
  const { error } = await sb.from("kh_accounts").insert({ code, name, parent_id: parent, type: p.type, is_group: str(fd, "is_group") === "on" });
  if (error) return { error: error.code === "23505" ? "الرمز مستخدم لحساب ثاني" : "ما قدرت أضيف الحساب" };
  revalidatePath("/finance", "layout");
  return { ok: "انضاف الحساب" };
}

export async function renameAccount(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  const sb = await db();
  const { error } = await sb.from("kh_accounts").update({ name: str(fd, "name"), active: str(fd, "active") !== "false" }).eq("id", str(fd, "id")).is("sys_key", null);
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/finance", "layout");
  return { ok: "انحفظ" };
}

/** سند قبض / دفع / قيد يدوي. lines: [{a, d, c, n}] */
export async function createVoucher(_p: FS, fd: FormData): Promise<FS> {
  await guard("fin", "e");
  let lines: unknown;
  try { lines = JSON.parse(str(fd, "lines") || "[]"); } catch { return { error: "في مشكلة بالسطور" }; }
  const sb = await db();
  const { data, error } = await sb.rpc("kh_create_voucher", { p_kind: str(fd, "kind"), p_date: str(fd, "entry_date") || null, p_desc: str(fd, "description") || null, p_lines: lines });
  if (error) return { error: error.message.includes("unbalanced") ? "القيد مش متوازن: مجموع المدين لازم يساوي مجموع الدائن" : error.message.includes("bad_account") ? "اختار حسابات فرعية (مش رئيسية)" : "ما قدرت أحفظ السند" };
  revalidatePath("/finance", "layout");
  redirect(`/finance/vouchers/${data}?created=1`);
}

/** حذف سند يدوي (السندات التلقائية بتنحذف من عمليتها الأصلية). */
export async function deleteVoucher(fd: FormData) {
  await guard("fin", "m");
  const sb = await db();
  await sb.from("kh_journal").delete().eq("id", str(fd, "id")).eq("auto", false);
  revalidatePath("/finance", "layout");
  redirect("/finance/vouchers");
}
