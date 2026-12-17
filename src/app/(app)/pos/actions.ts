"use server";

import { revalidatePath } from "next/cache";
import { canAppr, guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);

export type CartLine = { pid: string | null; name: string; price: number; qty: number };

export async function posCheckout(cart: CartLine[], customer: string, region: string, disc: number, method: string): Promise<{ id?: string; error?: string }> {
  const me = await guard("pos", "e");
  if (!cart.length) return { error: "السلة فارغة" };
  if (disc > 10 && !canAppr(me, "pos")) return { error: "الخصم فوق 10% يحتاج موافقة المدير" };
  if (!["cash", "card", "cheque", "transfer", "credit"].includes(method)) return { error: "طريقة دفع غير صحيحة" };
  const sb = await db();
  const { data, error } = await sb.rpc("kh_pos_sale", {
    p_items: cart.map((c) => ({ pid: c.pid, name: c.name, price: c.price, qty: c.qty })),
    p_customer: customer, p_region: region === "i" ? "i" : "w", p_disc: disc, p_method: method,
  });
  if (error) return { error: error.message.includes("no_stock") ? "لا يوجد مخزون كافٍ: " + error.message.split("no_stock:")[1] : "ما قدرت أتمم البيع" };
  revalidatePath("/", "layout");
  return { id: data as string };
}

export async function requestDiscount(customer: string, disc: number, total: number): Promise<FS> {
  const me = await guard("pos", "e");
  const sb = await db();
  const { error } = await sb.from("kh_decisions").insert({ kind: "disc", title: `خصم ${disc}% لـ ${customer || "زبون مباشر"} على مبلغ ${Math.round(total)} ₪`, requested_by: me.name });
  if (error) return { error: "ما قدرت أرسل الطلب" };
  revalidatePath("/dash");
  return { ok: "أُرسل طلب الموافقة للمدير في لوحة القيادة" };
}

export async function saveProduct(_p: FS, fd: FormData): Promise<FS> {
  await guard("pos", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم المنتج" };
  const row = { name: str(fd, "name"), price: num(fd, "price"), stock: num(fd, "stock"), barcode: str(fd, "barcode") || null };
  const sb = await db();
  const id = str(fd, "id");
  const { error } = id ? await sb.from("kh_products").update(row).eq("id", id) : await sb.from("kh_products").insert(row);
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/pos", "layout");
  return { ok: id ? "تم الحفظ" : "أُضيف المنتج" };
}

export async function toggleProduct(fd: FormData) {
  await guard("pos", "e");
  const sb = await db();
  await sb.from("kh_products").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  revalidatePath("/pos", "layout");
}
