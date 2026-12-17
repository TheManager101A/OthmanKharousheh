import Link from "next/link";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function PosSales() {
  await requireModule("pos");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").like("code", "POS-%").order("no", { ascending: false }).limit(300);
  const rows = (data ?? []) as OrderRow[];
  return (
    <>
      <PageHead title="فواتير نقطة البيع" />
      <div className="card">
        {rows.length === 0 ? <Empty>لا مبيعات بعد</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الفاتورة</th><th>الزبون</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td className="num"><b>{r.code}</b></td><td>{r.cust_name ?? "زبون مباشر"}</td><td className="num">{dshow(r.sale_date)}</td><td><Money v={r.sale_price} /></td>
                <td>{r.remaining < 1 ? <Tag tone="ok">مدفوعة</Tag> : <Tag tone="wn">آجل — <Money v={r.remaining} /></Tag>}</td>
                <td><Link href={`/orders/${r.id}/print?doc=invoice`} className="btn sm">🖨 طباعة</Link></td></tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={3}>المجموع</td><td><Money v={rows.reduce((a, r) => a + Number(r.sale_price), 0)} /></td><td colSpan={2}></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
