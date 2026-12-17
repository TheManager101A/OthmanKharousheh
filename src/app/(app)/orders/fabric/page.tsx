import Link from "next/link";
import { FlagCell } from "@/components/order-cells";
import { Empty, Kpi, Money, PageHead, StageTag, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function FabricTracking() {
  const me = await requireModule("orders");
  const ed = canEdit(me, "orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").or("fabric_available.eq.no,fabric_needed.in.(yes,less),fabric_returned.in.(yes,less)").not("stage", "in", "(sold,cancelled)").order("fabric_expected_date", { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  const waiting = rows.filter((r) => !["yes", "exist"].includes(r.fabric_received));
  const t = today();
  const overdue = waiting.filter((r) => r.fabric_expected_date && r.fabric_expected_date < t);
  return (
    <>
      <PageHead title="متابعة القماش" sub="الطلبيات اللي قماشها مش متوفر: نوعه ومورده، متى انطلب ومتى المتوقع يوصل، وتكلفته. لما يوصل غيّر «استلام القماش» إلى نعم." />
      <div className="kpis">
        <Kpi label="بانتظار وصول القماش" value={waiting.length} alert={waiting.length > 0} />
        <Kpi label="تأخر عن موعد وصوله" value={overdue.length} alert={overdue.length > 0} />
        <Kpi label="تكلفة القماش المنتظر" value={<Money v={waiting.reduce((a, r) => a + Number(r.fabric_cost), 0)} />} />
      </div>
      <div className="card">
        {rows.length === 0 ? <Empty>كل القماش متوفر ✓</Empty> : (
          <div className="tw"><table className="xl">
            <thead><tr><th>الطلبية</th><th>البيان / العميل</th><th>نوع القماش</th><th>المورد</th><th>تاريخ الطلب</th><th>موعد الوصول</th><th>التكلفة</th><th>استلام القماش</th><th>استلم قماشها؟</th><th>قماش مرتجع</th><th>المرحلة</th></tr></thead>
            <tbody>{rows.map((r) => {
              const late = r.fabric_expected_date && r.fabric_expected_date < t && !["yes", "exist"].includes(r.fabric_received);
              return (
                <tr key={r.id}>
                  <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td>
                  <td className="wrap">{r.statement}<div className="sub">{r.cust_name}</div></td>
                  <td>{r.fabric_name ?? <span className="sub">لم يُحدد</span>}</td>
                  <td>{r.supplier_name ?? "—"}</td>
                  <td className="num">{dshow(r.fabric_order_date)}</td>
                  <td className={`num${late ? " late" : ""}`}>{dshow(r.fabric_expected_date)}{late ? <> <Tag tone="er">متأخر</Tag></> : null}</td>
                  <td><Money v={r.fabric_cost} /></td>
                  <td><FlagCell id={r.id} field="fabric_received" kind="fab" value={r.fabric_received} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="fabric_got" kind="fab" value={r.fabric_got} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="fabric_returned" kind="fab" value={r.fabric_returned} editable={ed} /></td>
                  <td><StageTag stage={r.stage} /></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
