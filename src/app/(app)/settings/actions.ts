"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth";
import { DEFAULT_PERMS, MODULES, ROLES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);
const ERR: Record<string, string> = { email_exists: "البريد مستخدم لحساب آخر", invalid_email: "البريد غير صحيح", weak_password: "كلمة المرور 8 أحرف على الأقل", self_change: "ما بتقدر توقف حسابك أو تغيّر دورك", forbidden: "لا تملك صلاحية" };
const fail = (m?: string): FS => ({ error: Object.entries(ERR).find(([k]) => m?.includes(k))?.[1] ?? "ما قدرت أنفّذ العملية" });

export async function createStaff(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  const role = str(fd, "role");
  if (!ROLES.some((r) => r.key === role) || !str(fd, "name")) return { error: "عبّي الاسم والدور" };
  const sb = await db();
  const { data: uid, error } = await sb.rpc("kh_create_staff", { p_email: str(fd, "email"), p_name: str(fd, "name"), p_role: role, p_password: str(fd, "password"), p_phone: str(fd, "phone") });
  if (error) return fail(error.message);
  if (str(fd, "employee_id")) {
    const { data: st } = await sb.from("kh_staff").select("id").eq("auth_user_id", uid as string).maybeSingle();
    if (st) await sb.from("kh_employees").update({ staff_id: st.id }).eq("id", str(fd, "employee_id"));
    revalidatePath("/hr", "layout");
  }
  revalidatePath("/settings", "layout");
  return { ok: "أُنشئ الحساب — بيطلب منه تغيير كلمة المرور عند أول دخول" };
}

export async function updateStaff(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  const sb = await db();
  const { error } = await sb.rpc("kh_update_staff", { p_staff: str(fd, "id"), p_name: str(fd, "name"), p_role: str(fd, "role"), p_active: str(fd, "active") === "true", p_phone: str(fd, "phone") });
  if (error) return fail(error.message);
  revalidatePath("/settings", "layout");
  return { ok: "تم الحفظ" };
}

export async function resetPassword(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  const sb = await db();
  const { error } = await sb.rpc("kh_reset_staff_password", { p_staff: str(fd, "id"), p_password: str(fd, "password") });
  if (error) return fail(error.message);
  return { ok: "تم تعيين كلمة مرور مؤقتة — بيغيّرها عند الدخول" };
}

export async function setPerm(fd: FormData) {
  await guard("settings", "m");
  const role = str(fd, "role"), module = str(fd, "module"), level = str(fd, "level");
  if (role === "gm" || !MODULES.some((m) => m.key === module) || !["n", "v", "e", "m"].includes(level)) return;
  const sb = await db();
  await sb.rpc("kh_set_perm", { p_role: role, p_module: module, p_level: level });
  revalidatePath("/", "layout");
}

export async function saveWorkshop(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  if (!str(fd, "name")) return { error: "اكتب الاسم" };
  const sb = await db();
  const { error } = await sb.from("kh_workshops").insert({ name: str(fd, "name"), kind: str(fd, "kind") || "upholstery", phone: orNull(str(fd, "phone")) });
  if (error) return fail();
  revalidatePath("/", "layout");
  return { ok: "أُضيفت الورشة" };
}
export async function toggleWorkshop(fd: FormData) {
  await guard("settings", "m");
  const sb = await db();
  await sb.from("kh_workshops").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function saveWarehouse(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  if (!str(fd, "name")) return { error: "اكتب الاسم" };
  const sb = await db();
  const { error } = await sb.from("kh_warehouses").insert({ name: str(fd, "name"), location: orNull(str(fd, "location")), keeper_id: orNull(str(fd, "keeper_id")) });
  if (error) return fail();
  revalidatePath("/", "layout");
  return { ok: "أُضيف المخزن" };
}
export async function toggleWarehouse(fd: FormData) {
  await guard("settings", "m");
  const sb = await db();
  await sb.from("kh_warehouses").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function saveCompany(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  const sb = await db();
  const { error } = await sb.from("kh_settings").upsert([
    { key: "company", value: { name: str(fd, "name"), phone: str(fd, "phone"), address: str(fd, "address"), dealer_no: str(fd, "dealer_no"), whatsapp: str(fd, "whatsapp") } },
  ]);
  if (error) return fail();
  revalidatePath("/", "layout");
  return { ok: "تم حفظ الإعدادات" };
}

export async function wipeOperational(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("settings", "m");
  if (me.role !== "gm") return { error: "للمدير العام فقط" };
  if (str(fd, "confirm") !== "تصفير") return { error: "اكتب كلمة «تصفير» للتأكيد" };
  const sb = await db();
  const { error } = await sb.rpc("kh_wipe_operational");
  if (error) return fail(error.message);
  revalidatePath("/", "layout");
  return { ok: "تم حذف كل البيانات التشغيلية. الحسابات والصلاحيات والورش والمخازن والموردين باقية." };
}

/** Link an existing login to an employee record (or unlink). */
export async function linkEmployee(fd: FormData) {
  await guard("settings", "m");
  const sb = await db();
  const staff = str(fd, "staff_id"), emp = str(fd, "employee_id");
  await sb.from("kh_employees").update({ staff_id: null }).eq("staff_id", staff);
  if (emp) await sb.from("kh_employees").update({ staff_id: staff }).eq("id", emp);
  revalidatePath("/settings", "layout");
  revalidatePath("/hr", "layout");
}

/** Put every role back on the suggested levels for the current sections. */
export async function resetPerms(fd: FormData) {
  await guard("settings", "m");
  if (str(fd, "confirm") !== "yes") return;
  const sb = await db();
  for (const r of ROLES) {
    if (r.key === "gm") continue;
    const d = DEFAULT_PERMS[r.key as keyof typeof DEFAULT_PERMS] ?? {};
    for (const m of MODULES) await sb.rpc("kh_set_perm", { p_role: r.key, p_module: m.key, p_level: d[m.key] ?? "n" });
  }
  revalidatePath("/", "layout");
}
