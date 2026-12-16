import Link from "next/link";
import { Empty, Money, PageHead, StageTag, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { diffDays } from "@/lib/dates";
import { dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function Alerts() {
  await requireModule("dash");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("cancelled", false).neq("sold", "yes").or("late.eq.true,urgent.eq.true").order("due_date", { nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  const t = today();
  return (
    <>
      <PageHead title="المتأخرة والمستعجلة" sub="الطلبيات اللي تجاوزت موعد التسليم ولسا ما تحمّلت، والطلبيات المعلّمة مستعجلة." />
      <div className="card">
        {rows.length === 0 ? <Empty>ما في طلبيات متأخرة أو مستعجلة ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>الورشة</th><th>الموعد</th><th>التأخير</th><th>المرحلة</th><th>المتبقي</th></tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.id}>
                <td><Link href={`/orders/${x.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{x.code}</Link> {x.urgent ? <Tag tone="er">مستعجلة</Tag> : null}</td>
                <td>{x.statement}</td><td>{x.cust_name}</td><td>{x.workshop_name ?? "—"}</td>
                <td className="num">{dshow(x.due_date)}</td>
                <td>{x.late ? <b className="late">{diffDays(t, x.due_date!)} يوم</b> : "—"}</td>
                <td><StageTag stage={x.stage} /></td><td><Money v={x.remaining} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
