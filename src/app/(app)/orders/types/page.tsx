import Link from "next/link";
import { Empty, Money, PageHead, PrioTag, StageTag, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { TYPES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function OrdersByType({ searchParams }: { searchParams: Promise<{ q?: string; all?: string }> }) {
  await requireModule("orders");
  const sp = await searchParams;
  const sb = await db();
  let q = sb.from("kh_orders_v").select("*").order("due_date", { ascending: true, nullsFirst: false });
  if (sp.all !== "1") q = q.not("stage", "in", "(sold,cancelled)");
  if (sp.q) q = q.or(`code.ilike.%${sp.q}%,cust_name.ilike.%${sp.q}%,statement.ilike.%${sp.q}%`);
  const { data } = await q;
  const rows = (data ?? []) as OrderRow[];
  return (
    <>
      <PageHead title="الطلبيات حسب النوع" sub={`${rows.length} طلبية · ${rows.filter((r) => r.late).length} متأخرة — اضغط على النوع لفتح/إغلاق القائمة`} />
      <form className="card fl" method="get">
        <input className="inp" style={{ flex: 1 }} name="q" defaultValue={sp.q} placeholder="بحث…" />
        <label className="chk"><input type="checkbox" name="all" value="1" defaultChecked={sp.all === "1"} /> يشمل المباعة</label>
        <button className="btn">بحث</button>
      </form>
      {rows.length === 0 ? <Empty>لا توجد طلبيات</Empty> : TYPES.map((t) => {
        const l = rows.filter((r) => r.type === t.key);
        if (!l.length) return null;
        const late = l.filter((r) => r.late).length;
        return (
          <details key={t.key} className="card" open style={{ padding: 0, overflow: "hidden" }}>
            <summary className="rowb" style={{ cursor: "pointer", padding: "16px 20px" }}>
              <b style={{ fontSize: 16 }}>{t.label}</b>
              <span className="acts"><Tag tone="mu">{l.length}</Tag>{late ? <Tag tone="er">{late} متأخرة</Tag> : null}</span>
            </summary>
            <div className="tw" style={{ padding: "0 12px 12px" }}><table>
              <thead><tr><th>الطلبية</th><th>البيان</th><th>المرحلة</th><th>التقدم</th><th>الأولوية</th><th>التسليم</th><th>الإجمالي</th><th>المتبقي</th></tr></thead>
              <tbody>{l.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link><div className="sub">{r.cust_name}</div></td>
                  <td>{r.statement}</td><td><StageTag stage={r.stage} /></td><td className="num">{r.progress}%</td><td><PrioTag p={r.priority} /></td>
                  <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td><td><Money v={r.sale_price} /></td><td><Money v={r.remaining} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          </details>
        );
      })}
    </>
  );
}
