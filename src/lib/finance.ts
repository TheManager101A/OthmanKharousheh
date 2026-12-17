import { db } from "@/lib/supabase/server";

export type Period = { from: string; to: string };

/** Period figures used by the finance summary and the printable stock-take (جرد) report. */
export async function periodFigures({ from, to }: Period) {
  const sb = await db();
  const [sales, pays, exps, purch, payroll] = await Promise.all([
    sb.from("kh_orders").select("sale_price, region").eq("sold", "yes").eq("cancelled", false).gte("sale_date", from).lte("sale_date", to),
    sb.from("kh_payments").select("amount, method, cheque_status").gte("paid_on", from).lte("paid_on", to),
    sb.from("kh_expenses").select("amount, category, payroll_month").gte("spent_on", from).lte("spent_on", to),
    sb.from("kh_purchases").select("amount, paid, kind").gte("bought_on", from).lte("bought_on", to),
    sb.from("kh_payroll").select("net, month").gte("month", from.slice(0, 7)).lte("month", to.slice(0, 7)),
  ]);
  const s = sales.data ?? [];
  const salesTotal = s.reduce((a, x) => a + Number(x.sale_price), 0);
  const validPays = (pays.data ?? []).filter((p) => p.cheque_status !== "bounced");
  const byMethod: Record<string, number> = {};
  validPays.forEach((p) => { byMethod[p.method] = (byMethod[p.method] ?? 0) + Number(p.amount); });
  const expByCat: Record<string, number> = {};
  (exps.data ?? []).filter((e) => !e.payroll_month).forEach((e) => { expByCat[e.category] = (expByCat[e.category] ?? 0) + Number(e.amount); });
  const purByKind: Record<string, number> = {};
  (purch.data ?? []).forEach((p) => { purByKind[p.kind] = (purByKind[p.kind] ?? 0) + Number(p.amount); });
  const expenses = Object.values(expByCat).reduce((a, b) => a + b, 0);
  const purchases = Object.values(purByKind).reduce((a, b) => a + b, 0);
  const wages = (payroll.data ?? []).reduce((a, x) => a + Number(x.net), 0);
  return {
    salesCount: s.length, salesTotal,
    collected: validPays.reduce((a, p) => a + Number(p.amount), 0), byMethod,
    expenses, expByCat, purchases, purByKind, purchasesPaid: (purch.data ?? []).reduce((a, p) => a + Number(p.paid), 0), wages,
    profit: salesTotal - purchases - expenses - wages,
  };
}

export function monthRange(m?: string): Period & { month: string } {
  const now = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit" }).format(new Date());
  const month = m && /^\d{4}-\d{2}$/.test(m) ? m : now;
  const [y, mo] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { month, from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}
