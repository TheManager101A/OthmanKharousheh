"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function addTask(_p: FS, fd: FormData): Promise<FS> {
  await guard("prod", "e");
  if (!str(fd, "title")) return { error: "اكتب المهمة" };
  const sb = await db();
  const { error } = await sb.from("kh_tasks").insert({
    title: str(fd, "title"), employee_id: str(fd, "employee_id") || null, due_time: str(fd, "due_time") || null,
    priority: str(fd, "priority") || "n", day: str(fd, "day") || undefined,
  });
  if (error) return { error: "ما قدرت أضيف المهمة" };
  revalidatePath("/production", "layout");
  return { ok: "أُضيفت المهمة" };
}

export async function toggleTask(fd: FormData) {
  await guard("prod", "e");
  const sb = await db();
  await sb.from("kh_tasks").update({ done: str(fd, "done") === "true" }).eq("id", str(fd, "id"));
  revalidatePath("/production", "layout");
}

export async function removeTask(fd: FormData) {
  await guard("prod", "e");
  const sb = await db();
  await sb.from("kh_tasks").delete().eq("id", str(fd, "id"));
  revalidatePath("/production", "layout");
}

/** Daily tasks table: one free-text row per employee for the chosen day, plus the end-of-day result. */
export async function saveDayTasks(_p: FS, fd: FormData): Promise<FS> {
  await guard("prod", "e");
  const day = str(fd, "day");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "اختر اليوم" };
  const emps = fd.getAll("emp").map(String), texts = fd.getAll("text").map(String), results = fd.getAll("result").map(String), notes = fd.getAll("note").map(String);
  const sb = await db();
  const up: { employee_id: string; day: string; title: string; result: string | null; note: string | null; done: boolean }[] = [];
  const clear: string[] = [];
  emps.forEach((e, i) => {
    const t = (texts[i] ?? "").trim();
    if (!t) { clear.push(e); return; }
    const r = ["done", "partial", "not"].includes(results[i]) ? results[i] : null;
    up.push({ employee_id: e, day, title: t, result: r, note: (notes[i] ?? "").trim() || null, done: r === "done" });
  });
  if (up.length) {
    const { error } = await sb.from("kh_tasks").upsert(up, { onConflict: "employee_id,day" });
    if (error) return { error: "ما قدرت أحفظ المهام" };
  }
  if (clear.length) await sb.from("kh_tasks").delete().eq("day", day).in("employee_id", clear);
  revalidatePath("/production", "layout");
  return { ok: "تم حفظ مهام اليوم" };
}

/** آخر اليوم: مهمة النجار/القصيص خلصت = جاهزة خشب/قماش (والثنتين = جاهزة تصنيع تلقائياً بقاعدة البيانات). */
export async function setTaskDone(id: string, kind: "carp" | "cut", done: boolean): Promise<FS> {
  await guard("prod", "e");
  const sb = await db();
  const sent = kind === "carp" ? "carp_sent_at" : "cut_sent_at";
  const { error } = await sb.from("kh_orders").update({ [kind === "carp" ? "carp_done_at" : "cut_done_at"]: done ? new Date().toISOString() : null }).eq("id", id).not(sent, "is", null);
  if (error) return { error: "ما قدرت أحفظ، جرّب مرة ثانية" };
  revalidatePath("/production", "layout");
  revalidatePath("/orders", "layout");
  revalidatePath("/dash", "layout");
  return { ok: done ? (kind === "carp" ? "صارت جاهزة خشب" : "صارت جاهزة قماش") : "رجعت للمهام" };
}

/** كم طلبية بيقدر يخلّص النجار والقصيص باليوم (0 = بدون حد، كلها على اليوم). */
export async function savePlanCapacity(_p: FS, fd: FormData): Promise<FS> {
  await guard("settings", "m");
  const n = (k: string) => Math.max(0, Math.min(99, Math.round(Number(str(fd, k)) || 0)));
  const sb = await db();
  const { error } = await sb.from("kh_settings").upsert({ key: "workshop_plan", value: { carp: n("carp"), cut: n("cut") } });
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/production/tasks");
  return { ok: "انحفظ" };
}
