import { blockWh } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import { NewOrderForm, type OrderInit } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { addDays, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { orderFormInit } from "@/lib/data";

/** Edit an order after the customer asks for a change. */
export default async function EditOrder({ params }: { params: Promise<{ id: string }> }) {
  await blockWh();
  const me = await requireModule("orders");
  const { id } = await params;
  if (!canEdit(me, "orders")) redirect(`/orders/${id}`);
  const sb = await db();
  const [o, c, s] = await Promise.all([
    orderFormInit(id),
    sb.from("kh_customers").select("id, name, phone, city, address").order("name").limit(3000),
    sb.from("kh_suppliers").select("id, name").eq("active", true).eq("kind", "fabric").order("name"),
  ]);
  if (!o) notFound();
  // موردين القماش بس — ومعهم أي مورد مستعمل أصلاً بقماش هالطلبية (عشان ما يضيع)
  const used = ((o as unknown as { fabrics?: { supplier_id: string }[] }).fabrics ?? []).map((f) => f.supplier_id).filter((x) => x && !(s.data ?? []).some((y) => y.id === x));
  const extra = used.length ? (await sb.from("kh_suppliers").select("id, name").in("id", used)).data ?? [] : [];
  const t = today();
  return (
    <>
      <PageHead title={me.role === "gm" && !o.approved && !o.cancelled ? `ترجمة وإكمال الطلبية ${o.code ?? ""}` : `تعديل الطلبية ${o.code ?? ""}`} sub="أي تعديل بيتسجّل بسجل الطلبية باسمك وسببه. إذا تغيّرت تفاصيل النجار أو القصيص، بترجع الطلبية لسلة الطباعة الخاصة فيهم." />
      <NewOrderForm customers={c.data ?? []} suppliers={[...(s.data ?? []), ...extra]} todayStr={t} dueDefault={addDays(t, 21)} nextCode={o.code ?? ""} init={o as unknown as OrderInit} isGm={me.role === "gm"} />
    </>
  );
}
