"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

/** رسالة داخلية لموظف محدد أو للكل. */
export async function sendMessage(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me) return { error: "سجّل دخول" };
  const body = String(fd.get("body") ?? "").trim();
  const to = String(fd.get("to") ?? "");
  if (!body) return { error: "اكتب الرسالة" };
  const sb = await db();
  const { error } = await sb.from("kh_messages").insert({ from_id: me.id, to_id: to === "all" ? null : to, body: body.slice(0, 4000) });
  if (error) return { error: "ما قدرت أبعت الرسالة" };
  revalidatePath("/messages"); revalidatePath("/", "layout");
  return { ok: "انبعتت" };
}
