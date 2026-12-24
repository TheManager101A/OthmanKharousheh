import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/supabase/server";
import { MODULES, type Level, type Module, type Role } from "@/lib/meta";

export type Me = {
  id: string; email: string; name: string; role: Role; mustChangePassword: boolean;
  perms: Record<Module, Level>;
};

/** Current signed-in staff member with their permission levels, or null. */
export const getMe = cache(async (): Promise<Me | null> => {
  const sb = await db();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data: s } = await sb.from("kh_staff").select("id, email, full_name, role, active, must_change_password").eq("auth_user_id", auth.user.id).maybeSingle();
  if (!s || !s.active) return null;
  const { data: p } = await sb.from("kh_role_perms").select("module, level").eq("role", s.role);
  const perms = Object.fromEntries(MODULES.map((m) => [m.key, "n"])) as Record<Module, Level>;
  (p ?? []).forEach((r) => { perms[r.module as Module] = r.level as Level; });
  return { id: s.id, email: s.email, name: s.full_name, role: s.role, mustChangePassword: s.must_change_password, perms };
});

export const canView = (me: Me, m: Module) => me.perms[m] !== "n";
export const canEdit = (me: Me, m: Module) => me.perms[m] === "e" || me.perms[m] === "m";
export const canAppr = (me: Me, m: Module) => me.perms[m] === "m";

/** First module the role can open — used as its landing page. */
export const landing = (me: Me) => MODULES.find((m) => canView(me, m.key))?.href ?? "/login";

/** Page guard. */
export async function requireModule(m: Module): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.mustChangePassword) redirect("/change-password");
  if (!canView(me, m)) redirect(landing(me));
  return me;
}

/** Server-action guard: throws if the level is missing (RLS enforces it again in the database). */
export async function guard(m: Module, need: "v" | "e" | "m" = "e"): Promise<Me> {
  const me = await getMe();
  if (!me || me.mustChangePassword) throw new Error("forbidden");
  const ok = need === "v" ? canView(me, m) : need === "e" ? canEdit(me, m) : canAppr(me, m);
  if (!ok) throw new Error("forbidden");
  return me;
}

/** أمين مخزن المنجرة أو الداخل: بيشوف بيانات الطلبية بس (بدون أسعار وتفاصيل نجار/قصيص وسجل ملاحظات). */
export const isWh = (me: Pick<Me, "role">) => me.role === "warehouse" || me.role === "warehouse_in";
export async function blockWh(): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login");
  if (isWh(me)) redirect("/orders");
  return me;
}
