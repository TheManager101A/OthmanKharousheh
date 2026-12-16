import Link from "next/link";
import { FlagCell } from "@/components/order-cells";
import { Empty, Kpi, PageHead, StageTag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { diffDays } from "@/lib/dates";
import { dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function FabricTracking() {
  const me = await requireModule("orders");
  const ed = canEdit(me, "orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").or("fabric_needed.in.(yes,less),fabric_returned.in.(yes,less)").not("stage", "in", "(sold,cancelled)").order("fabric_order_date", { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  const waiting = rows.filter((r) => !["yes", "exist"].includes(r.fabric_received));
  const t = today();
  return (
    <>
      <PageHead title="متابعة القماش" sub="الطلبيات اللي مطلوب لها قماش: اسم القماش والمورد وتاريخ الطلب، وهل وصل، وهل استلمته الورشة، وهل في قماش مرتجع." />
      <div className="kpis">
        <Kpi label="مطلوب لها قماش" value={rows.length} />
        <Kpi label="بانتظار وصول القماش" value={waiting.length} alert={waiting.length > 0} />
        <Kpi label="متأخر أكثر من 7 أيام" value={waiting.filter((r) => r.fabric_order_date && diffDays(t, r.fabric_order_date) > 7).length} />
        <Kpi label="قماش مرتجع" value={rows.filter((r) => ["yes", "less"].includes(r.fabric_returned)).length} />
      </div>
      <div className="card">
        {rows.length === 0 ? <Empty>لا توجد طلبيات بحاجة لقماش حالياً ✓</Empty> : (
          <div className="tw"><table className="xl">
            <thead><tr><th>الطلبية</th><th>البيان</th><th>اسم القماش</th><th>المورد</th><th>تاريخ الطلب</th><th>منذ</th><th>مطلوب قماش</th><th>استلام القماش</th><th>الورشة</th><th>استلم قماشها؟</th><th>قماش مرتجع</th><th>المرحلة</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td>
                <td className="wrap">{r.statement}<div className="sub">{r.cust_name}</div></td>
                <td>{r.fabric_name ?? <span className="sub">لم يُحدد</span>}</td>
                <td>{r.supplier_name ?? "—"}</td>
                <td className="num">{dshow(r.fabric_order_date)}</td>
                <td className="num">{r.fabric_order_date ? `${diffDays(t, r.fabric_order_date)} يوم` : "—"}</td>
                <td><FlagCell id={r.id} field="fabric_needed" kind="fab" value={r.fabric_needed} editable={ed} /></td>
                <td><FlagCell id={r.id} field="fabric_received" kind="fab" value={r.fabric_received} editable={ed} /></td>
                <td>{r.workshop_name ?? "—"}</td>
                <td><FlagCell id={r.id} field="fabric_got" kind="fab" value={r.fabric_got} editable={ed} /></td>
                <td><FlagCell id={r.id} field="fabric_returned" kind="fab" value={r.fabric_returned} editable={ed} /></td>
                <td><StageTag stage={r.stage} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
