import Link from "next/link";
import { FlagCell } from "@/components/order-cells";
import { Empty, PageHead, StageTag, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

const ACTIVE = ["yes", "less", "exist"];

export default async function Workshops() {
  const me = await requireModule("orders");
  const ed = canEdit(me, "orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").not("stage", "in", "(sold,cancelled,loaded)").order("due_date", { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  const groups: [string, string, OrderRow[]][] = [
    ["for_mahdi", "طلبيات مهدي", rows.filter((r) => ACTIVE.includes(r.for_mahdi))],
    ["for_abu_nasser", "طلبيات أبو ناصر", rows.filter((r) => ACTIVE.includes(r.for_abu_nasser))],
    ["", "غير موزّعة", rows.filter((r) => !ACTIVE.includes(r.for_mahdi) && !ACTIVE.includes(r.for_abu_nasser))],
  ];
  return (
    <>
      <PageHead title="الطلبيات حسب الورشة" sub="نفس عمودي «طلبية لمهدي» و«طلبية لأبو ناصر» في الإكسل. غيّر الخلية لتوزيع الطلبية، وتابع استلام القماش والجاهزية." />
      {groups.map(([key, label, list]) => (
        <details key={label} className="card" open={list.length > 0 && key !== ""}>
          <summary className="rowb" style={{ cursor: "pointer" }}><h2>{label}</h2><span className="acts"><Tag tone="mu">{list.length} طلبية</Tag>{list.filter((r) => r.late).length ? <Tag tone="er">{list.filter((r) => r.late).length} متأخرة</Tag> : null}</span></summary>
          {list.length === 0 ? <Empty>لا يوجد</Empty> : (
            <div className="tw"><table className="xl">
              <thead><tr><th>الطلبية</th><th>البيان</th><th>العميل</th><th>طلبية لمهدي</th><th>طلبية لأبو ناصر</th><th>استلم قماشها؟</th><th>جاهزة الخشب</th><th>جاهزة القماش</th><th>جاهزة التصنيع</th><th>التسليم</th><th>المرحلة</th></tr></thead>
              <tbody>{list.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td>
                  <td className="wrap">{r.statement}</td><td>{r.cust_name}</td>
                  <td><FlagCell id={r.id} field="for_mahdi" kind="fab" value={r.for_mahdi} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="for_abu_nasser" kind="fab" value={r.for_abu_nasser} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="fabric_got" kind="fab" value={r.fabric_got} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="wood_ready" kind="yn" value={r.wood_ready} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="fabric_ready" kind="yn" value={r.fabric_ready} editable={ed} /></td>
                  <td><FlagCell id={r.id} field="mfg_ready" kind="yn" value={r.mfg_ready} editable={ed} /></td>
                  <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td>
                  <td><StageTag stage={r.stage} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </details>
      ))}
    </>
  );
}
