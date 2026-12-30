import Link from "next/link";
import { Empty, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, dtshow, ono } from "@/lib/format";
import { richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";
import { orderMatch } from "@/lib/ships";
import { OrderSearch } from "@/components/order-search";

export default async function InsideStock({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  await requireModule("inv2");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("location", "inside_wh").eq("cancelled", false).order("inside_received_at", { ascending: false });
  const rows = ((data ?? []) as OrderRow[]).filter((o) => orderMatch(o, q));
  return (
    <>
      <PageHead title="البضاعة بمخزن الداخل" sub={`${rows.length} طلبية مخزّنة. كل طلبية بتفاصيلها، ومن «مواعيد التسليم» بتحدد متى بتطلع للزبون.`} />
      <OrderSearch q={q} />
      {rows.length === 0 ? <Empty>{q ? "ما في طلبية بهالرقم بالمخزن" : "المخزن فاضي"}</Empty> : (
        <div className="grid g2">{rows.map((o) => (
          <div key={o.id} className="card">
            <div className="hd"><Link href={`/orders/${o.id}`}><b className="num" style={{ color: "var(--br)", fontSize: 16 }}>{ono(o)}</b></Link><span className="sub">استُلمت {dtshow(o.inside_received_at)}</span></div>
            <b>{o.statement}</b>
            <div className="frm">
              <div className="fld">الزبون<b style={{ color: "var(--tx)" }}>{o.ship_name}</b></div>
              <div className="fld">الهاتف<b className="num" style={{ color: "var(--tx)" }}>{o.ship_phone ?? "—"}</b></div>
              <div className="fld">العنوان<b style={{ color: "var(--tx)" }}>{[o.ship_city, o.ship_address].filter(Boolean).join(" · ") || "—"}</b></div>
              <div className="fld">موعد التسليم<b className="num" style={{ color: "var(--tx)" }}>{dshow(o.delivery_appt ?? o.due_date)}</b></div>
              <div className="fld">الباقي على الزبون<b style={{ color: o.remaining > 0 ? "var(--er)" : "var(--ok)" }}><Money v={o.remaining} /></b></div>
            </div>
            {o.delivery_notes ? <div style={{ background: "#f8ebd0", borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap" }}><b>🚚 ملاحظات التوصيل:</b> {o.delivery_notes}</div> : null}
            {o.carpenter_details || o.cutter_details ? <div className="sub">{richText(o.carpenter_details).slice(0, 80)} {richText(o.cutter_details).slice(0, 80)}</div> : null}
          </div>
        ))}</div>
      )}
    </>
  );
}
