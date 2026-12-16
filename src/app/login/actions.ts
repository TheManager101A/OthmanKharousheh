"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { getMe, landing } from "@/lib/auth";
import type { FS } from "@/components/forms";

export async function signIn(_p: FS, fd: FormData): Promise<FS> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "أدخل البريد وكلمة المرور" };
  const sb = await db();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: "البريد أو كلمة المرور غير صحيحة" };
  const me = await getMe();
  if (!me) {
    await sb.auth.signOut();
    return { error: "هذا الحساب غير مسجّل كموظف في نظام خروشة أو موقوف" };
  }
  redirect(me.mustChangePassword ? "/change-password" : landing(me));
}

export async function signOut() {
  const sb = await db();
  await sb.auth.signOut();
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
