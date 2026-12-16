"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

function row(fd: FormData) {
  return {
    name: str(fd, "name"), phone: orNull(str(fd, "phone")), phone2: orNull(str(fd, "phone2")), city: orNull(str(fd, "city")),
    region: str(fd, "region") === "i" ? "i" : "w", address: orNull(str(fd, "address")), notes: orNull(str(fd, "notes")),
  };
}

export async function addCustomer(_p: FS, fd: FormData): Promise<FS> {
  await guard("customers", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الزبون" };
  const sb = await db();
  const { data, error } = await sb.from("kh_customers").insert(row(fd)).select("id").single();
  if (error || !data) return { error: "ما قدرت أضيف الزبون" };
  revalidatePath("/customers", "layout");
  redirect(`/customers/${data.id}`);
}

export async function updateCustomer(_p: FS, fd: FormData): Promise<FS> {
  await guard("customers", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الزبون" };
  const sb = await db();
  const { error } = await sb.from("kh_customers").update(row(fd)).eq("id", str(fd, "id"));
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/customers", "layout");
  return { ok: "تم الحفظ" };
}

export async function deleteCustomer(fd: FormData) {
  await guard("customers", "m");
  const sb = await db();
  await sb.from("kh_customers").delete().eq("id", str(fd, "id"));
  revalidatePath("/customers", "layout");
  redirect("/customers");
}
