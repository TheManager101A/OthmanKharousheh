import Link from "next/link";
import { Empty, Kpi, PageHead, Tag } from "@/components/ui";
import { canEdit, canView, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function CompanyStock() {
  const me = await requireModule("inv");
  const sb = await db();
  const [{ data }, { data: pending }] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("mfg_ready", "yes").gte("progress", 100).in("location", ["factory", "company_wh"]).eq("cancelled", false).order("due_date", { nullsFirst: false }),
    sb.from("kh_shipment_orders").select("order_id, kh_shipments!inner(no, status, kind)").eq("kh_shipments.kind", "transfer").eq("kh_shipments.status", "plan"),
  ]);
  const rows = (data ?? []) as OrderRow[];
  const planned = new Map((pending ?? []).map((p) => [p.order_id, (p.kh_shipments as unknown as { no: number }).no]));
  return (
    <>
      <PageHead title="البضاعة الجاهزة بالمنجرة" sub="الطلبيات اللي خلص تصنيعها («جاهزة التصنيع») وموجودة بالمنجرة، لسا ما انتقلت لمخزن الداخل.">
        {canView(me, "deliv") && (canEdit(me, "deliv") || canEdit(me, "inv")) ? <Link href="/delivery" className="btn pri">🚚 تحويل للنقل لمخزن الداخل</Link> : null}
      </PageHead>
      <div className="kpis">
        <Kpi label="طلبيات جاهزة بالمنجرة" value={rows.length} />
        <Kpi label="محجوزة على نقلة" value={rows.filter((r) => planned.has(r.id)).length} />
        <Kpi label="متأخرة عن موعد التسليم" value={rows.filter((r) => r.due_date && r.due_date < new Date().toISOString().slice(0, 10)).length} />
      </div>
      <div className="card">
        {rows.length === 0 ? <Empty>ما في طلبيات جاهزة بالمنجرة حالياً</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>العميل</th><th>موقعها</th><th>موعد التسليم</th><th>النقل</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td><td>{r.statement}</td><td>{r.cust_name}</td>
                <td className="sub">بالمنجرة</td><td className="num">{dshow(r.due_date)}</td>
                <td>{planned.has(r.id) ? <Tag tone="wn">على نقلة #{planned.get(r.id)}</Tag> : <Tag tone="mu">بانتظار التحويل</Tag>}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
