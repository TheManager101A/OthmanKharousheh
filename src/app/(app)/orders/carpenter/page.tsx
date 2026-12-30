import { blockWh } from "@/lib/auth";
import { PrintBasket, type BasketRow } from "@/components/print-basket";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { cleanRich, richText } from "@/lib/rich";
import { ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function Basket() {
  await blockWh();
  const me = await requireModule("orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").not("carp_sent_at", "is", null).eq("cancelled", false).order("urgent", { ascending: false }).order("due_date", { ascending: true, nullsFirst: false });
  const rows: BasketRow[] = ((data ?? []) as OrderRow[]).map((o) => ({
    id: o.id, code: o.code, no: o.no, cust_name: o.cust_name, cust_phone: o.cust_phone, statement: o.statement, details: cleanRich(o.carpenter_details), drawing: o.carpenter_drawing,
    fabric_name: o.fabric_name, order_date: o.order_date, due_date: o.due_date, urgent: o.urgent, ref: ono(o), notes: richText(o.notes), qty: o.qty, printed_at: o.carp_printed_at,
  }));
  return (
    <>
      <div className="screen-only"><PageHead title="🪚 سلة النجار" sub="هون بتوصل الطلبيات اللي بعتتها من سجل الطلبيات. حدد واطبع، وإذا شلت طلبية من السلة بترجع مش جاهزة." /></div>
      <PrintBasket rows={rows} kind="carp" canEdit={canEdit(me, "orders")} />
    </>
  );
}
