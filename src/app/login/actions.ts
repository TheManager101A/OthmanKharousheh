"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LAST_COOKIE, REMEMBER_COOKIE, REMEMBER_DAYS, writeLast } from "@/lib/session";
import { db } from "@/lib/supabase/server";
import { getMe, landing } from "@/lib/auth";
import type { FS } from "@/components/forms";

export async function signIn(_p: FS, fd: FormData): Promise<FS> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "دخّل الإيميل وكلمة السر" };
  const remember = fd.get("remember") === "on";
  const store = await cookies();
  const secure = process.env.NODE_ENV === "production";
  store.set(REMEMBER_COOKIE, remember ? "1" : "0", { httpOnly: true, sameSite: "lax", secure, path: "/", ...(remember ? { maxAge: REMEMBER_DAYS * 86400 } : {}) });
  const sb = await db({ remember });
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("rate") || m.includes("too many")) return { error: "محاولات كثير ورا بعض — استنى دقيقة وجرّب مرة ثانية" };
    return { error: "الإيميل أو كلمة السر غلط" };
  }
  const me = await getMe();
  if (!me) {
    await sb.auth.signOut();
    return { error: "هالحساب مش مسجّل كموظف بالنظام أو موقوف — احكي مع المدير العام" };
  }
  store.set(LAST_COOKIE, writeLast(email, me.name), { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 180 * 86400 });
  redirect(me.mustChangePassword ? "/change-password" : landing(me));
}

/** «مش أنت؟» — forget the remembered account on this device. */
export async function forgetLast() {
  const store = await cookies();
  store.delete(LAST_COOKIE);
  redirect("/login");
}

export async function signOut() {
  const sb = await db();
  await sb.auth.signOut();
  // بعد الخروج الصفحة بترجع فاضية وجاهزة لأي حساب
  const store = await cookies();
  store.delete(LAST_COOKIE);
  store.delete(REMEMBER_COOKIE);
  redirect("/login");
}

export async function changePassword(_p: FS, fd: FormData): Promise<FS> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "كلمة المرور 8 أحرف على الأقل" };
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return { error: "لازم تحتوي أحرف وأرقام" };
  if (password !== String(fd.get("confirm") ?? "")) return { error: "كلمتا المرور غير متطابقتين" };
  const me = await getMe();
  if (!me) redirect("/login");
  const sb = await db();
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { error: "ما قدرت أغيّر كلمة المرور: " + error.message };
  await sb.rpc("kh_mark_password_changed");
  redirect(landing(me));
}
