import Link from "next/link";
import { receiveInWarehouse } from "@/app/(app)/orders/actions";
import { Empty, Kpi, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups, type OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function Incoming() {
  const me = await requireModule("inv");
  const ed = canEdit(me, "inv");
  const sb = await db();
  const [ready, inProd, lk] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("mfg_ready", "yes").eq("location", "factory").eq("cancelled", false).order("due_date", { nullsFirst: false }),
    sb.from("kh_orders_v").select("*").in("stage", ["production", "fabric_wait", "new"]).eq("location", "factory").order("due_date", { nullsFirst: false }).limit(200),
    lookups(),
  ]);
  const rows = (ready.data ?? []) as OrderRow[];
  const coming = (inProd.data ?? []) as OrderRow[];
  const whs = lk.warehouses.filter((w) => w.active);
  return (
    <>
      <PageHead title="الوارد من المنجرة" sub="الطلبيات اللي صارت «جاهزة التصنيع» (أو تعلّمت «تم تجهيزها للنقل» بالإنتاج) وما استلمها مخزن الشركة لسا. أمين مخزن الشركة بيأكد الاستلام." />
      <div className="kpis">
        <Kpi label="جاهزة بانتظار الاستلام" value={rows.length} alert={rows.length > 0} />
        <Kpi label="قيد التصنيع (قادمة)" value={coming.length} />
      </div>
      <div className="card">
        <h2>جاهزة — بانتظار الاستلام في المخزن</h2>
        {rows.length === 0 ? <Empty>لا يوجد وارد حالياً ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>الورشة</th><th>موعد التسليم</th><th>استلام</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link>{r.urgent ? <> <Tag tone="er">مستعجلة</Tag></> : null}</td>
                <td>{r.statement}</td><td>{r.cust_name}</td><td>{r.workshop_name ?? "—"}</td>
                <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td>
                <td>{ed ? (
                  <form action={receiveInWarehouse} className="fl">
                    <input type="hidden" name="id" value={r.id} />
                    <select className="sel" name="warehouse_id" defaultValue={r.warehouse_id ?? whs[0]?.id ?? ""} style={{ height: 32 }}><Opts list={whs.map((w) => [w.id, w.name])} /></select>
                    <button className="btn sm pri">✓ استلمت</button>
                  </form>
                ) : <span className="sub">—</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <div className="card">
        <h2>قادمة من المنجرة (قيد التصنيع)</h2>
        {coming.length === 0 ? <Empty>—</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الورشة</th><th>جاهزة الخشب</th><th>جاهزة القماش</th><th>موعد التسليم</th></tr></thead>
            <tbody>{coming.map((r) => (
              <tr key={r.id}><td className="num"><b>{r.code}</b></td><td>{r.statement}</td><td>{r.workshop_name ?? "—"}</td>
                <td>{r.wood_ready === "yes" ? <Tag tone="ok">نعم</Tag> : <Tag tone="mu">—</Tag>}</td>
                <td>{r.fabric_ready === "yes" ? <Tag tone="ok">نعم</Tag> : <Tag tone="mu">—</Tag>}</td>
                <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
