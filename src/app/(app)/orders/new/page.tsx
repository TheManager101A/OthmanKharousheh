import { blockWh } from "@/lib/auth";
import { redirect } from "next/navigation";
import { NewOrderForm } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { addDays, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { nextOrderCode } from "@/lib/data";

export default async function NewOrder() {
  await blockWh();
  const me = await requireModule("orders");
  if (!canEdit(me, "orders")) redirect("/orders");
  const sb = await db();
  const [c, s, last] = await Promise.all([
    sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
    sb.from("kh_suppliers").select("id, name").eq("active", true).eq("kind", "fabric").order("name"),
    nextOrderCode(today()),
  ]);
  const t = today();
  return (
    <>
      <PageHead title="طلبية جديدة" />
      <NewOrderForm customers={c.data ?? []} suppliers={s.data ?? []} todayStr={t} dueDefault={addDays(t, 21)} nextCode={last} isGm={me.role === "gm"} />
    </>
  );
}
