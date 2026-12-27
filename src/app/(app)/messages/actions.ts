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

export type ChatMsg = { id: string; from_id: string; to_id: string | null; body: string; created_at: string; edited_at: string | null; seen: { id: string; at: string }[] };
export type ChatConv = { id: string; label: string; sub: string; unread: number; last: string | null; lastBody: string | null };
export type ChatState = { me: string; isGm: boolean; staff: { id: string; name: string }[]; convs: ChatConv[]; unread: number; msgs: ChatMsg[] };

/** بيانات نافذة الشات: المحادثات وعدد غير المقروء، ورسائل المحادثة المفتوحة (وبيعلّمها مقروءة). */
export async function chatState(conv: string | null): Promise<ChatState | null> {
  const me = await getMe();
  if (!me) return null;
  const sb = await db();
  const [{ data: dir }, { data: all }, { data: reads }] = await Promise.all([
    sb.rpc("kh_staff_list"),
    sb.from("kh_messages").select("id, from_id, to_id, body, created_at, edited_at").order("created_at", { ascending: true }).limit(3000),
    sb.from("kh_message_reads").select("message_id, staff_id, read_at"),
  ]);
  const staff = ((dir ?? []) as { id: string; full_name: string; role: string }[]);
  const others = staff.filter((s) => s.id !== me.id);
  const msgs = (all ?? []) as Omit<ChatMsg, "seen">[];
  const readBy = new Map<string, { id: string; at: string }[]>();
  (reads ?? []).forEach((r) => readBy.set(r.message_id, [...(readBy.get(r.message_id) ?? []), { id: r.staff_id, at: r.read_at }]));
  const inConv = (m: Omit<ChatMsg, "seen">, c: string) => (c === "all" ? m.to_id === null : (m.from_id === me.id && m.to_id === c) || (m.from_id === c && m.to_id === me.id));
  const isUnread = (m: Omit<ChatMsg, "seen">) => m.from_id !== me.id && !(readBy.get(m.id) ?? []).some((r) => r.id === me.id);
  let list: ChatMsg[] = [];
  if (conv && (conv === "all" || others.some((s) => s.id === conv))) {
    const raw = msgs.filter((m) => inConv(m, conv));
    const toMark = raw.filter(isUnread);
    if (toMark.length) {
      const now = new Date().toISOString();
      await sb.from("kh_message_reads").insert(toMark.map((m) => ({ message_id: m.id, staff_id: me.id })));
      toMark.forEach((m) => readBy.set(m.id, [...(readBy.get(m.id) ?? []), { id: me.id, at: now }]));
    }
    list = raw.slice(-200).map((m) => ({ ...m, seen: (readBy.get(m.id) ?? []).filter((r) => r.id !== m.from_id) }));
  }
  const convs: ChatConv[] = [{ id: "all", label: "📢 رسالة للكل", sub: "كل الموظفين" }, ...others.map((s) => ({ id: s.id, label: s.full_name, sub: s.role }))].map((c) => {
    const inC = msgs.filter((m) => inConv(m, c.id));
    const l = inC[inC.length - 1];
    return { ...c, unread: inC.filter(isUnread).length, last: l?.created_at ?? null, lastBody: l?.body ?? null };
  }).sort((a, b) => (a.id === "all" ? -1 : b.id === "all" ? 1 : (b.last ?? "").localeCompare(a.last ?? "")));
  return { me: me.id, isGm: me.role === "gm", staff: staff.map((s) => ({ id: s.id, name: s.id === me.id ? "أنا" : s.full_name })), convs, unread: convs.reduce((a, c) => a + c.unread, 0), msgs: list };
}

/** إرسال من نافذة الشات. */
export async function chatSend(to: string, body: string): Promise<{ error?: string }> {
  const me = await getMe();
  if (!me) return { error: "سجّل دخول" };
  const t = body.trim();
  if (!t) return { error: "اكتب الرسالة" };
  const sb = await db();
  const { error } = await sb.from("kh_messages").insert({ from_id: me.id, to_id: to === "all" ? null : to, body: t.slice(0, 4000) });
  return error ? { error: "ما قدرت أبعت الرسالة" } : {};
}

/** تعديل رسالة — بس صاحبها (مفروض كمان بقاعدة البيانات). */
export async function chatEdit(id: string, body: string): Promise<{ error?: string }> {
  const me = await getMe();
  if (!me) return { error: "سجّل دخول" };
  const t = body.trim();
  if (!t) return { error: "اكتب الرسالة" };
  const sb = await db();
  const { data, error } = await sb.from("kh_messages").update({ body: t.slice(0, 4000) }).eq("id", id).eq("from_id", me.id).select("id");
  if (error || !data?.length) return { error: "ما قدرت أعدّل الرسالة" };
  revalidatePath("/messages");
  return {};
}
