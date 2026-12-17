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
