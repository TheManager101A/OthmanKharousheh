import { redirect } from "next/navigation";
import { NewOrderForm } from "@/components/new-order-form";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups, vatRates } from "@/lib/data";
import { addDays, today } from "@/lib/format";

export default async function NewOrder() {
  const me = await requireModule("orders");
  if (!canEdit(me, "orders")) redirect("/orders");
  const [lk, vat] = await Promise.all([lookups(), vatRates()]);
  const t = today();
  return (
    <>
      <PageHead title="طلبية جديدة" sub="نفس طريقة التسجيل على الإكسل: البيان، الطلبية، القماش والمورد، الورشة، سعر البيع والعميل — مع بنود وعربون وموعد تسليم." />
      <NewOrderForm
        customers={lk.customers}
        suppliers={lk.suppliers.filter((s) => s.active && s.kind === "fabric")}
        workshops={lk.workshops.filter((w) => w.active)}
        warehouses={lk.warehouses.filter((w) => w.active)}
        vat={vat} todayStr={t} dueDefault={addDays(t, 21)}
      />
    </>
  );
}
