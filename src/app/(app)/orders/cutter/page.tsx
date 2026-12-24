import { blockWh } from "@/lib/auth";
import { PrintBasket, type BasketRow } from "@/components/print-basket";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { cleanRich } from "@/lib/rich";
import { db } from "@/lib/supabase/server";

export default async function Basket() {
  await blockWh();
  const me = await requireModule("orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").or("cutter_details.not.is.null,cutter_drawing.not.is.null").eq("cancelled", false).eq("approved", true).order("due_date", { ascending: true, nullsFirst: false });
  const rows: BasketRow[] = ((data ?? []) as OrderRow[]).filter((o) => (o.cutter_details ?? "").trim() || o.cutter_drawing).map((o) => ({
    id: o.id, code: o.code, no: o.no, cust_name: o.cust_name, cust_phone: o.cust_phone, statement: o.statement, details: cleanRich(o.cutter_details), drawing: o.cutter_drawing,
    fabric_name: o.fabric_name, order_date: o.order_date, due_date: o.due_date, urgent: o.urgent, printed_at: o.cut_printed_at,
  }));
  return (
    <>
      <div className="screen-only"><PageHead title="✂️ طلبيات القصيص" sub="كل طلبية بتنحفظ فيها تفاصيل بتنزل هون تلقائياً. حدد الطلبيات اللي بدك تطبعها، بتشوف تحت معاينة الورقة مرتبة حسب عددها وكل طلبية كاملة، اطبعها وبعدها علّمها «تم طباعتها». إذا عدّل الزبون التفاصيل بترجع الطلبية للسلة." /></div>
      <PrintBasket rows={rows} kind="cut" canEdit={canEdit(me, "orders")} />
    </>
  );
}
