import Link from "next/link";
import { FlagCell } from "@/components/order-cells";
import { Empty, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups, type OrderRow } from "@/lib/data";
import { dshow, dtshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function InStock() {
  const me = await requireModule("inv");
  const sb = await db();
  const [{ data }, lk] = await Promise.all([
    sb.from("kh_orders_v").select("*").not("wh_received_at", "is", null).neq("loaded", "yes").eq("cancelled", false).order("due_date", { nullsFirst: false }),
    lookups(),
  ]);
  const rows = (data ?? []) as OrderRow[];
  const canLoad = canEdit(me, "inv") || canEdit(me, "orders") || canEdit(me, "deliv");
  return (
    <>
      <PageHead title="البضاعة الموجودة في المخزن" sub="طلبيات جاهزة ومستلمة، بانتظار التحميل للزبون. لما تتحمّل غيّر «تحميل الطلبية» إلى نعم." />
      {lk.warehouses.filter((w) => w.active).map((w) => {
        const list = rows.filter((r) => r.warehouse_id === w.id);
        return (
          <div key={w.id} className="card">
            <div className="hd"><h2>{w.name}</h2><Tag tone="mu">{list.length} طلبية</Tag></div>
            {list.length === 0 ? <Empty>فارغ</Empty> : (
              <div className="tw"><table>
                <thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>الهاتف</th><th>استُلمت</th><th>موعد التسليم</th><th>تحميل الطلبية</th></tr></thead>
                <tbody>{list.map((r) => (
                  <tr key={r.id}><td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td><td>{r.statement}</td><td>{r.cust_name}</td><td className="num">{r.cust_phone ?? "—"}</td>
                    <td className="num sub">{dtshow(r.wh_received_at)}</td><td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td>
                    <td><FlagCell id={r.id} field="loaded" kind="yn" value={r.loaded} editable={canLoad} /></td></tr>
                ))}</tbody>
              </table></div>
            )}
          </div>
        );
      })}
      {rows.some((r) => !r.warehouse_id) ? <div className="card"><h2>بدون مخزن محدد</h2>{rows.filter((r) => !r.warehouse_id).map((r) => <Link key={r.id} href={`/orders/${r.id}`} className="num">{r.code}</Link>)}</div> : null}
    </>
  );
}
