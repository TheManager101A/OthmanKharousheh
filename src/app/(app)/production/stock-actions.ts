"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);
const orNull = (v: string) => (v === "" ? null : v);

export async function addMaterial(_p: FS, fd: FormData): Promise<FS> {
  await guard("inv", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الصنف" };
  const sb = await db();
  const { error } = await sb.from("kh_materials").insert({
    name: str(fd, "name"), unit: str(fd, "unit") || "قطعة", qty: num(fd, "qty"), min_qty: num(fd, "min_qty"), cost: num(fd, "cost"),
    supplier_id: orNull(str(fd, "supplier_id")), warehouse_id: orNull(str(fd, "warehouse_id")),
  });
  if (error) return { error: "ما قدرت أضيف الصنف" };
  revalidatePath("/production", "layout");
  return { ok: "أُضيف الصنف" };
}

export async function moveStock(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("inv", "e");
  const id = str(fd, "id");
  let q = num(fd, "qty");
  if (!(q > 0)) return { error: "اكتب كمية صحيحة" };
  const sb = await db();
  const { data: m } = await sb.from("kh_materials").select("qty, name").eq("id", id).maybeSingle();
  if (!m) return { error: "الصنف غير موجود" };
  if (str(fd, "dir") === "out") {
    if (q > Number(m.qty)) return { error: `الرصيد الحالي ${m.qty} فقط` };
    q = -q;
  }
  const { error } = await sb.from("kh_materials").update({ qty: Math.round((Number(m.qty) + q) * 100) / 100 }).eq("id", id);
  if (error) return { error: "ما قدرت أحدّث المخزون" };
  await sb.from("kh_stock_moves").insert({ material_id: id, qty: q, note: orNull(str(fd, "note")), staff_name: me.name });
  revalidatePath("/production", "layout");
  return { ok: q > 0 ? "تم إدخال الكمية" : "تم صرف الكمية" };
}

export async function updateMaterial(_p: FS, fd: FormData): Promise<FS> {
  await guard("inv", "e");
  const sb = await db();
  const { error } = await sb.from("kh_materials").update({ min_qty: num(fd, "min_qty"), cost: num(fd, "cost"), unit: str(fd, "unit") || "قطعة" }).eq("id", str(fd, "id"));
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/production", "layout");
  return { ok: "تم" };
}

/** Store-keeper asks the manager to approve a purchase (appears under «قرارات بانتظارك»). */
export async function requestPurchase(fd: FormData) {
  const me = await guard("inv", "e");
  const sb = await db();
  const { data: m } = await sb.from("kh_materials").select("id, name, unit, qty, min_qty, cost").eq("id", str(fd, "id")).maybeSingle();
  if (!m) return;
  const q = Math.max(1, Number(m.min_qty) * 2 - Number(m.qty));
  await sb.from("kh_decisions").insert({ kind: "buy", title: `شراء ${m.name} ${q} ${m.unit} (${Math.round(q * Number(m.cost)).toLocaleString("en-US")} ₪)`, requested_by: me.name, material_id: m.id, qty: q });
  revalidatePath("/production", "layout");
  revalidatePath("/dash", "layout");
}
