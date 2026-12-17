import { notFound, redirect } from "next/navigation";
import { NewOrderForm, type OrderInit } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { addDays, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** Edit an order after the customer asks for a change. */
export default async function EditOrder({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("orders");
  const { id } = await params;
  if (!canEdit(me, "orders")) redirect(`/orders/${id}`);
  const sb = await db();
  const [{ data: o }, c, s] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle(),
    sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
    sb.from("kh_suppliers").select("id, name").eq("active", true).order("name"),
  ]);
  if (!o) notFound();
  const t = today();
  return (
    <>
      <PageHead title={`تعديل الطلبية ${o.code ?? ""}`} sub="أي تعديل بيتسجّل بسجل الطلبية باسمك وسببه. إذا تغيّرت تفاصيل النجار أو القصيص، بترجع الطلبية لسلة الطباعة الخاصة فيهم." />
      <NewOrderForm customers={c.data ?? []} suppliers={s.data ?? []} todayStr={t} dueDefault={addDays(t, 21)} nextNo={o.no} init={o as OrderInit} />
    </>
  );
}
