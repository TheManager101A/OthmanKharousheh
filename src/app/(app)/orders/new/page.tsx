import { redirect } from "next/navigation";
import { NewOrderForm } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { addDays, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function NewOrder() {
  const me = await requireModule("orders");
  if (!canEdit(me, "orders")) redirect("/orders");
  const sb = await db();
  const [c, s, last] = await Promise.all([
    sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
    sb.from("kh_suppliers").select("id, name").eq("active", true).order("name"),
    sb.from("kh_orders").select("no").order("no", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const t = today();
  return (
    <>
      <PageHead title="طلبية جديدة" />
      <NewOrderForm customers={c.data ?? []} suppliers={s.data ?? []} todayStr={t} dueDefault={addDays(t, 21)} nextNo={(last.data?.no ?? 0) + 1} />
    </>
  );
}
