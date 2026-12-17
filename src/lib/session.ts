/** «تذكرني»: with it the session cookies live 14 days, without it they end when the browser closes. */
export const REMEMBER_COOKIE = "kh_remember";
export const LAST_COOKIE = "kh_last";
export const REMEMBER_DAYS = 14;

type Opts = { maxAge?: number; expires?: Date; [k: string]: unknown };
export function sessionOptions<T extends Opts>(options: T | undefined, remember: boolean): T {
  const o = { ...(options ?? {}) } as T;
  if (remember) { o.maxAge = REMEMBER_DAYS * 86400; delete o.expires; }
  else { delete o.maxAge; delete o.expires; }
  return o;
}

/** Last account used on this device (name + email only) for the quick sign-in. */
export function readLast(v: string | undefined): { e: string; n: string } | null {
  if (!v) return null;
  try {
    const x = JSON.parse(Buffer.from(v, "base64url").toString("utf8"));
    return typeof x?.e === "string" && typeof x?.n === "string" ? x : null;
  } catch { return null; }
}
export const writeLast = (e: string, n: string) => Buffer.from(JSON.stringify({ e, n })).toString("base64url");
