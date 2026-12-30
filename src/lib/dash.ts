import { cache } from "react";
import type { CenterRow } from "@/components/order-center";
import type { OrderRow } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { addDays, today } from "@/lib/format";

/** Orders for the dashboard tabs (active + sold this month), loaded once per request. */
export const dashOrders = cache(async () => {
  const sb = await db();
  const t = today();
  const monthStart = `${t.slice(0, 7)}-01`;
  const { data } = await sb.from("kh_orders_v").select("*").or(`sold.neq.yes,sale_date.gte.${monthStart}`).order("due_date", { ascending: true, nullsFirst: false });
  const all = (data ?? []) as OrderRow[];
  const active = all.filter((o) => !["sold", "cancelled"].includes(o.stage));
  return {
    all, monthStart,
    active,
    late: active.filter((o) => o.late),
    production: all.filter((o) => ["production", "fabric_wait"].includes(o.stage)),
    ready: all.filter((o) => ["ready", "loaded"].includes(o.stage)),
    receivables: active.filter((o) => Number(o.remaining) > 0),
    soldMonth: all.filter((o) => o.sold === "yes" && !o.cancelled && o.sale_date && o.sale_date >= monthStart),
    // تذكير: موعد التسليم خلال 15 يوم ولسا ما بلّش التصنيع
    remind: active.filter((o) => o.due_date && o.due_date >= t && o.due_date <= addDays(t, 15) && ["new", "fabric_wait"].includes(o.stage)),
    hold: all.filter((o) => o.stage === "hold"),
    pending: all.filter((o) => o.stage === "pending" || Number(o.edits_pending) > 0),
    notes: all.filter((o) => Number(o.notes_unseen) > 0),
  };
});

export const toCenter = (l: OrderRow[], fab: Map<string, CenterRow["fab"]> = new Map()): CenterRow[] => l.map((x) => ({
  wood: x.wood_ready === "yes", fabricReady: x.fabric_ready === "yes", mfg: x.mfg_ready === "yes",
  fab: fab.get(x.id) ?? (["yes", "exist"].includes(x.fabric_received) ? "arrived" : null),
  id: x.id, code: x.code, dealer_ref: x.dealer_ref, cust_name: x.cust_name, region: x.region, stage: x.stage, priority: x.priority, urgent: x.urgent,
  due_date: x.due_date, late: x.late, remaining: Number(x.remaining), sale_price: Number(x.sale_price), progress: x.progress, depts: x.depts ?? {}, statement: x.statement,
}));

/** حالة القماش لكل طلبية: لسا ما انطلب / انطلب وبالطريق / وصل (حسب الأقمشة اللي «بدنا نطلبها»). */
export async function fabricStates(ids: string[]): Promise<Map<string, "todo" | "ordered" | "arrived">> {
  const out = new Map<string, "todo" | "ordered" | "arrived">();
  if (!ids.length) return out;
  const sb = await db();
  const { data } = await sb.from("kh_order_fabrics").select("order_id, available, order_date, received").in("order_id", ids).eq("available", "no");
  const by = new Map<string, { order_date: string | null; received: boolean }[]>();
  (data ?? []).forEach((x) => by.set(x.order_id, [...(by.get(x.order_id) ?? []), x]));
  by.forEach((l, id) => out.set(id, l.some((x) => !x.received && !x.order_date) ? "todo" : l.some((x) => !x.received) ? "ordered" : "arrived"));
  return out;
}
