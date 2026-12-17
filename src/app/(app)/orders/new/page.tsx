import { redirect } from "next/navigation";
import { NewOrderForm } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups, vatRates } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { addDays, today } from "@/lib/format";

export default async function NewOrder() {
  const me = await requireModule("orders");
  if (!canEdit(me, "orders")) redirect("/orders");
  const sb = await db();
  const [lk, vat, last] = await Promise.all([lookups(), vatRates(), sb.from("kh_orders").select("no").order("no", { ascending: false }).limit(1).maybeSingle()]);
  const t = today();
  return (
    <>
      <PageHead title="طلبية جديدة" sub="آلية التدخيل نفسها في ملف الإكسل: كل الأعمدة بالترتيب، ومعها نوع الطلبية والأولوية والأقسام والبنود والعربون من التصميم." />
      <NewOrderForm
        customers={lk.customers}
        suppliers={lk.suppliers.filter((s) => s.active)}
        workshops={lk.workshops.filter((w) => w.active)}
        warehouses={lk.warehouses.filter((w) => w.active)}
        vat={vat} todayStr={t} dueDefault={addDays(t, 21)} nextNo={(last.data?.no ?? 0) + 1}
      />
    </>
  );
}
