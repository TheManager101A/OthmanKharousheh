"use server";

import { db } from "@/lib/supabase/server";

/** جلسة رسم على الجهاز اللوحي: بترجع رمز للرابط/QR. */
export async function drawNew(): Promise<string | null> {
  const sb = await db();
  const { data, error } = await sb.rpc("kh_draw_new");
  return error ? null : (data as string);
}

export async function drawGet(token: string): Promise<{ image: string | null; at: string | null }> {
  if (!/^[0-9a-f-]{36}$/.test(token)) return { image: null, at: null };
  const sb = await db();
  const { data } = await sb.rpc("kh_draw_get", { p_token: token });
  const r = (data as { image: string | null; updated_at: string }[] | null)?.[0];
  return { image: r?.image ?? null, at: r?.updated_at ?? null };
}

export async function drawPut(token: string, image: string | null): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/.test(token)) return false;
  if (image && (!image.startsWith("data:image/png;base64,") || image.length > 2_500_000)) return false;
  const sb = await db();
  const { data } = await sb.rpc("kh_draw_put", { p_token: token, p_image: image });
  return !!data;
}
