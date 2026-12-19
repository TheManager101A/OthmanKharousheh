import { db } from "@/lib/supabase/server";

export type Account = { id: string; code: string; name: string; parent_id: string | null; type: AccType; is_group: boolean; sys_key: string | null; customer_id: string | null; supplier_id: string | null; active: boolean };
export type AccType = "asset" | "liability" | "equity" | "revenue" | "expense";
export type JLine = { id: string; journal_id: string; account_id: string; debit: number; credit: number; note: string | null; no: number; kind: string; entry_date: string; description: string | null; auto: boolean };

export const ACC_TYPES: Record<AccType, string> = { asset: "الموجودات", liability: "المطلوبات", equity: "حقوق الملكية", revenue: "الإيرادات", expense: "المصاريف" };
/** أسماء السندات زي الشامل. */
export const VOUCHER_KINDS: Record<string, string> = { receipt: "سند قبض", payment: "سند دفع", journal: "سند قيد", sale: "فاتورة مبيعات", purchase: "فاتورة مشتريات", opening: "قيد افتتاحي" };
/** الموجودات والمصاريف طبيعتها مدينة، والباقي دائنة. */
export const debitNature = (t: AccType) => t === "asset" || t === "expense";

export async function loadAccounts(): Promise<Account[]> {
  const sb = await db();
  const { data } = await sb.from("kh_accounts").select("*").order("code");
  return (data ?? []) as Account[];
}

/** كل سطور القيود (مع بيانات السند) بفترة، أو لحد تاريخ. */
export async function loadLines(opts: { from?: string; to?: string; accountIds?: string[] } = {}): Promise<JLine[]> {
  const sb = await db();
  let q = sb.from("kh_journal_lines").select("id, journal_id, account_id, debit, credit, note, kh_journal!inner(no, kind, entry_date, description, auto)").limit(50000);
  if (opts.from) q = q.gte("kh_journal.entry_date", opts.from);
  if (opts.to) q = q.lte("kh_journal.entry_date", opts.to);
  if (opts.accountIds?.length) q = q.in("account_id", opts.accountIds);
  const { data } = await q;
  return (data ?? []).map((r) => {
    const j = r.kh_journal as unknown as { no: number; kind: string; entry_date: string; description: string | null; auto: boolean };
    return { id: r.id, journal_id: r.journal_id, account_id: r.account_id, debit: Number(r.debit), credit: Number(r.credit), note: r.note, ...j };
  }).sort((a, b) => (a.entry_date === b.entry_date ? a.no - b.no : a.entry_date < b.entry_date ? -1 : 1));
}

/** الحساب وكل الحسابات اللي تحته. */
export function descendants(accounts: Account[], id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) accounts.filter((a) => a.parent_id === out[i]).forEach((a) => out.push(a.id));
  return out;
}

/** مجاميع كل حساب (مع تجميع الحسابات الفرعية داخل الرئيسية). */
export function rollup(accounts: Account[], lines: JLine[]) {
  const own = new Map<string, { d: number; c: number }>();
  lines.forEach((l) => { const x = own.get(l.account_id) ?? { d: 0, c: 0 }; x.d += l.debit; x.c += l.credit; own.set(l.account_id, x); });
  const total = new Map<string, { d: number; c: number }>();
  const calc = (id: string): { d: number; c: number } => {
    if (total.has(id)) return total.get(id)!;
    const s = { ...(own.get(id) ?? { d: 0, c: 0 }) };
    accounts.filter((a) => a.parent_id === id).forEach((ch) => { const x = calc(ch.id); s.d += x.d; s.c += x.c; });
    total.set(id, s);
    return s;
  };
  accounts.forEach((a) => calc(a.id));
  return total;
}

/** رصيد حسب طبيعة الحساب (موجب = على طبيعته). */
export const natural = (a: Pick<Account, "type">, s: { d: number; c: number }) => (debitNature(a.type) ? s.d - s.c : s.c - s.d);

export function depth(accounts: Account[], a: Account): number {
  let n = 0, p = a.parent_id;
  while (p) { n++; p = accounts.find((x) => x.id === p)?.parent_id ?? null; }
  return n;
}
