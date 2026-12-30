import Link from "next/link";
import { Empty, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dashOrders } from "@/lib/dash";
import { dshow, dtshow, ono } from "@/lib/format";

export default async function Page() {
  await requireModule("dash");
  const d = await dashOrders();
  return (
    <>
      <PageHead title="⏸ الطلبيات الواقفة" sub="طلبيات انوقف العمل فيها، مع سبب التوقف. بترجع للشغل من صفحة الطلبية." />
      <div className="card">
        {d.hold.length === 0 ? <Empty>ما في طلبيات واقفة ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الوسيط</th><th>سبب التوقف</th><th>وقّفها</th><th>موعد التسليم</th><th>السعر</th></tr></thead>
            <tbody>{d.hold.map((o) => (
              <tr key={o.id}><td><Link href={`/orders/${o.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link></td><td>{o.statement}</td><td>{o.cust_name}</td>
                <td className="late">{o.hold_reason ?? "—"}</td><td className="sub">{o.hold_by ?? ""}<div>{o.hold_at ? dtshow(o.hold_at) : ""}</div></td><td className="num">{dshow(o.due_date)}</td><td><Money v={o.sale_price} /></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
