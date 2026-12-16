import Link from "next/link";
import { FlagCell } from "@/components/order-cells";
import { Empty, PageHead, StageTag, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { addDays, dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function Outgoing() {
  const me = await requireModule("inv");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").neq("loaded", "yes").neq("sold", "yes").eq("cancelled", false).not("due_date", "is", null).order("due_date");
  const rows = (data ?? []) as OrderRow[];
  const t = today(), wk = addDays(t, 7);
  const groups: [string, OrderRow[], string][] = [
    ["متأخرة عن موعدها", rows.filter((r) => r.due_date! < t), "er"],
    ["اليوم", rows.filter((r) => r.due_date === t), "wn"],
    ["خلال 7 أيام", rows.filter((r) => r.due_date! > t && r.due_date! <= wk), "in"],
    ["لاحقاً", rows.filter((r) => r.due_date! > wk), "mu"],
  ];
  const canLoad = canEdit(me, "inv") || canEdit(me, "orders") || canEdit(me, "deliv");
  return (
    <>
      <PageHead title="الصادر حسب المواعيد" sub="كل طلبية بيدخلها المدير بموعد تسليم بتظهر هون، عشان أمين المخزن يعرف شو لازم يطلع وإمتى — وهل هي جاهزة ومستلمة أو لسا بالمنجرة." />
      {groups.map(([label, list, tone]) => (
        <div key={label} className="card">
          <div className="hd"><h2>{label}</h2><Tag tone={tone}>{list.length}</Tag></div>
          {list.length === 0 ? <Empty>لا يوجد</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>الموعد</th><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>العنوان</th><th>المرحلة</th><th>في المخزن؟</th><th>تحميل الطلبية</th></tr></thead>
              <tbody>{list.map((r) => (
                <tr key={r.id}>
                  <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td>
                  <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link></td>
                  <td>{r.statement}</td><td>{r.cust_name}<div className="sub num" style={{ textAlign: "start" }}>{r.cust_phone ?? ""}</div></td>
                  <td className="sub">{[r.cust_city, r.cust_address].filter(Boolean).join(" · ") || "—"}</td>
                  <td><StageTag stage={r.stage} /></td>
                  <td>{r.wh_received_at ? <Tag tone="ok">{r.warehouse_name ?? "نعم"}</Tag> : <Tag tone="wn">لسا بالمنجرة</Tag>}</td>
                  <td><FlagCell id={r.id} field="loaded" kind="yn" value={r.loaded} editable={canLoad} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      ))}
    </>
  );
}
