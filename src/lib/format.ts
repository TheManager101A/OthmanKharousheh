const TZ = "Asia/Jerusalem";

export const fmt = (n: number | string | null | undefined) => Math.round(Number(n) || 0).toLocaleString("en-US");
export const money = (n: number | string | null | undefined) => `${fmt(n)} ₪`;

/** Today as YYYY-MM-DD in Palestine time. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function addDays(d: string, n: number): string {
  const x = new Date(d + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export const dshow = (d: string | null | undefined) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : "—");
export function dtshow(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
export const monthOf = (d: string) => d.slice(0, 7);


/** رقم الطلبية المعتمد بكل المعاملات: رقم طلبية الزبون/التاجر، ورمز المصنع (KH) بس لما ما في رقم. */
export const ono = (o: { dealer_ref?: string | null; code?: string | null } | null | undefined) => (o?.dealer_ref?.trim() || o?.code || "—");
