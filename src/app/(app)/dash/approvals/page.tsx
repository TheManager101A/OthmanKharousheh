import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { Empty, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dshow, dtshow, ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { approveOrder, decideEdit } from "../../orders/actions";

/** موافقات المدير: الطلبيات الجديدة والتعديلات. */
export default async function Approvals() {
  const me = await requireModule("dash");
  const gm = me.role === "gm";
  const sb = await db();
  const [{ data: orders }, { data: edits }] = await Promise.all([
    sb.from("kh_orders_v").select("id, code, statement, cust_name, end_name, sale_price, due_date, created_at, qty, details, details_he").eq("stage", "pending").order("created_at", { ascending: false }),
    sb.from("kh_order_edits").select("id, order_id, reason, by_name, created_at, kh_orders(code, dealer_ref, statement)").eq("status", "pend").order("created_at", { ascending: false }),
  ]);
  return (
    <>
      <PageHead title="✅ بانتظار موافقة المدير" sub="الطلبيات الجديدة اللي دخّلها الموظفين ما بتنزل للمنجرة إلا بعد موافقة المدير. وكل تعديل على طلبية بيوصل هون مع سببه." />
      <div className="card">
        <h2>طلبيات جديدة</h2>
        {(orders ?? []).length === 0 ? <Empty>ما في طلبيات جديدة بانتظار الموافقة ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>الوسيط</th><th>الزبون</th><th>السعر</th><th>التسليم</th><th>الترجمة</th><th>انضافت</th>{gm ? <th></th> : null}</tr></thead>
            <tbody>{(orders ?? []).map((o) => (
              <tr key={o.id}><td><Link href={`/orders/${o.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link></td><td>{o.statement} <span className="sub num">×{o.qty}</span></td><td>{o.cust_name}</td><td>{o.end_name ?? "—"}</td>
                <td><Money v={o.sale_price ?? 0} /></td><td className="num">{dshow(o.due_date)}</td><td>{o.details ? <span style={{ color: "#2f7d5b", fontWeight: 700 }}>✓ مترجمة</span> : o.details_he ? <span style={{ color: "#9a6a15", fontWeight: 700 }}>بالعبري — بدها ترجمة</span> : <span className="sub">—</span>}</td><td className="sub">{dtshow(o.created_at)}</td>
                {gm ? <td style={{ whiteSpace: "nowrap" }}><span className="acts">
                  <Link href={`/orders/${o.id}/edit`} className="btn sm">🌐 ترجمة وإكمال</Link>
                  <form action={approveOrder}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="ok" value="1" /><button className="btn sm pri">✓ موافقة</button></form>
                  <form action={approveOrder}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="ok" value="0" /><ConfirmButton className="btn sm dng" message="رفض الطلبية؟ رح تتحوّل لملغية.">رفض</ConfirmButton></form>
                </span></td> : null}</tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <div className="card">
        <h2>تعديلات على طلبيات</h2>
        {(edits ?? []).length === 0 ? <Empty>ما في تعديلات بانتظار الموافقة ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>سبب التعديل</th><th>عدّلها</th><th>التاريخ</th>{gm ? <th></th> : null}</tr></thead>
            <tbody>{(edits ?? []).map((e) => {
              const o = e.kh_orders as unknown as { code: string; statement: string | null } | null;
              return (
                <tr key={e.id}><td><Link href={`/orders/${e.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link><div className="sub">{o?.statement}</div></td>
                  <td style={{ whiteSpace: "pre-wrap" }}>{e.reason}</td><td>{e.by_name}</td><td className="sub">{dtshow(e.created_at)}</td>
                  {gm ? <td style={{ whiteSpace: "nowrap" }}><span className="acts">
                    <form action={decideEdit}><input type="hidden" name="id" value={e.order_id} /><input type="hidden" name="edit" value={e.id} /><input type="hidden" name="ok" value="1" /><button className="btn sm pri">✓ موافقة</button></form>
                    <form action={decideEdit}><input type="hidden" name="id" value={e.order_id} /><input type="hidden" name="edit" value={e.id} /><input type="hidden" name="ok" value="0" /><button className="btn sm dng" title="بيرجّع القيم القديمة للطلبية">رفض وإرجاع</button></form>
                  </span></td> : null}</tr>
              );
            })}</tbody>
          </table></div>
        )}
        {!gm ? <span className="sub" style={{ textAlign: "start" }}>الموافقة والرفض للمدير العام بس.</span> : null}
      </div>
    </>
  );
}
