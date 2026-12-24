import Link from "next/link";
import { Empty, PageHead, StageTag, Tag } from "@/components/ui";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { LOCATIONS } from "@/lib/meta";

/** قائمة الطلبيات لأمين المخزن: بيانات الطلبية بس، بدون أسعار ولا تفاصيل نجار/قصيص. */
export function WhOrders({ rows, q, all }: { rows: OrderRow[]; q?: string; all?: boolean }) {
  return (
    <>
      <PageHead title="الطلبيات" sub="بيانات الطلبيات ومراحلها ومكانها. اكبس على الطلبية عشان تشوف تفاصيلها وتبعت ملاحظة للدعم الفني والمدير." />
      <div className="card">
        <form method="get" className="filters">
          <label className="fld" style={{ flex: 1, minWidth: 240 }}>بحث<input className="inp" name="q" defaultValue={q} placeholder="رمز الطلبية، البيان، اسم الزبون أو رقمه" /></label>
          <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" name="all" value="1" defaultChecked={all} /> عرض المسلّمة كمان</label>
          <button className="btn">عرض</button>
        </form>
        {rows.length === 0 ? <Empty>ما في طلبيات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الكمية</th><th>الزبون</th><th>المرحلة</th><th>مكانها</th><th>موعد التسليم</th><th>موعد التوصيل</th></tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.id} className="clk">
                <td><Link href={`/orders/${o.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{o.code}</Link></td>
                <td>{o.statement}{o.urgent ? <> <Tag tone="er">مستعجلة</Tag></> : null}</td>
                <td className="num">{o.qty}</td>
                <td>{o.end_name ?? "—"}{o.end_city ? <div className="sub">{o.end_city}</div> : null}</td>
                <td><StageTag stage={o.stage} /></td>
                <td><Tag tone={LOCATIONS[o.location]?.tone ?? "mu"}>{LOCATIONS[o.location]?.label ?? "—"}</Tag></td>
                <td className={`num${o.late ? " late" : ""}`}>{dshow(o.due_date)}</td>
                <td className="num">{dshow(o.delivery_appt)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
