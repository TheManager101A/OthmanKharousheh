import Link from "next/link";
import { blockWh } from "@/lib/auth";
import { redirect } from "next/navigation";
import { NewOrderForm } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { addDays, today, ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { nextOrderCode } from "@/lib/data";

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  await blockWh();
  const me = await requireModule("orders");
  if (!canEdit(me, "orders")) redirect("/orders");
  const sb = await db();
  const [c, s, last] = await Promise.all([
    sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
    sb.from("kh_suppliers").select("id, name").eq("active", true).eq("kind", "fabric").order("name"),
    nextOrderCode(today()),
  ]);
  const { data: so } = saved ? await sb.from("kh_orders_v").select("id, code, statement, approved").eq("id", saved).maybeSingle() : { data: null };
  const t = today();
  return (
    <>
      <PageHead title="طلبية جديدة" />
      {so ? <div className="msg-ok" style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>✓ انحفظت الطلبية <b className="num">{ono(so)}</b> — {so.statement}{so.approved ? "" : " (بانتظار موافقة المدير)"}<Link href={`/orders/${so.id}`} className="btn sm">فتح الطلبية</Link></div> : null}
      <NewOrderForm key={saved ?? "new"} customers={c.data ?? []} suppliers={s.data ?? []} todayStr={t} dueDefault={addDays(t, 21)} nextCode={last} isGm={me.role === "gm"} />
    </>
  );
}
