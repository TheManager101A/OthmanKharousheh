import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { Empty, Kpi, Money, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { addDays, dshow, today } from "@/lib/format";
import { richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";
import { fabricStep } from "../actions";

type Tab = "todo" | "ordered" | "arrived";
const TABS: [Tab, string][] = [["todo", "بانتظار الطلب من المورد"], ["ordered", "تم الطلب — بالطريق"], ["arrived", "وصل القماش"]];

/** Fabric orders: every order whose fabric is not available becomes a fabric order here until the fabric arrives. */
export default async function FabricOrders({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireModule("orders");
  const ed = canEdit(me, "orders");
  const sp = await searchParams;
  const tab: Tab = sp.tab === "ordered" || sp.tab === "arrived" ? sp.tab : "todo";
  const sb = await db();
  const t = today();
  const { data } = await sb.from("kh_orders_v").select("*").eq("fabric_available", "no").eq("cancelled", false).order("fabric_expected_date", { ascending: true, nullsFirst: false });
  const all = (data ?? []) as OrderRow[];
  const got = (r: OrderRow) => ["yes", "exist"].includes(r.fabric_received);
  const groups: Record<Tab, OrderRow[]> = {
    todo: all.filter((r) => !got(r) && !r.fabric_order_date),
    ordered: all.filter((r) => !got(r) && r.fabric_order_date),
    arrived: all.filter((r) => got(r) && r.updated_at >= addDays(t, -30)),
  };
  const list = groups[tab];
  const overdue = groups.ordered.filter((r) => r.fabric_expected_date && r.fabric_expected_date < t);
  const bySupplier = new Map<string, OrderRow[]>();
  list.forEach((r) => { const k = r.fabric_supplier_id ?? ""; bySupplier.set(k, [...(bySupplier.get(k) ?? []), r]); });

  return (
    <>
      <PageHead title="طلبيات القماش" sub="أي طلبية بيتسجّل فيها إن القماش «غير متوفر» بتتحول لطلبية قماش هون: اطلبها من المورد، حدد متى بتوصل، ولما توصل علّمها «وصل» — الطلبية بتكمل للتصنيع تلقائياً." />
      <div className="kpis">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/orders/fabric?tab=${k}`} className={`kpi${k === "todo" && groups.todo.length ? " alert" : ""}`} style={tab === k ? { borderColor: "var(--br)", background: "#fbf3e2", boxShadow: "0 0 0 3px rgba(184,137,63,.15)" } : undefined}>
            <span>{l}</span><b>{groups[k].length}</b><small>{k === "ordered" && overdue.length ? `${overdue.length} تأخرت عن موعدها` : k === "arrived" ? "آخر 30 يوم" : "اضغط للعرض"}</small>
          </Link>
        ))}
        <Kpi label="تكلفة القماش المنتظر" value={<Money v={[...groups.todo, ...groups.ordered].reduce((a, r) => a + Number(r.fabric_cost), 0)} />} />
      </div>

      {list.length === 0 ? <Empty>{tab === "todo" ? "لا يوجد قماش بانتظار الطلب ✓" : tab === "ordered" ? "لا يوجد قماش بالطريق" : "لا يوجد"}</Empty> : [...bySupplier.entries()].map(([sup, rows]) => (
        <div key={sup || "none"} className="card">
          <div className="hd">
            <h2>{rows[0].supplier_name ?? "بدون مورد محدد"}</h2>
            <span className="acts"><Tag tone="mu">{rows.length} طلبية قماش</Tag><b><Money v={rows.reduce((a, r) => a + Number(r.fabric_cost), 0)} /></b>
              {tab !== "arrived" ? <Link href={`/orders/fabric/print?supplier=${sup}&tab=${tab}`} className="btn sm">🖨 ورقة طلب للمورد</Link> : null}</span>
          </div>
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>نوع القماش</th><th>تفاصيل القصيص</th><th>العميل</th><th>تسليم الطلبية</th><th>تاريخ الطلب</th><th>موعد الوصول</th><th>التكلفة</th>{ed ? <th>إجراء</th> : null}</tr></thead>
            <tbody>{rows.map((r) => {
              const late = !got(r) && r.fabric_expected_date && r.fabric_expected_date < t;
              return (
                <tr key={r.id}>
                  <td><Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link><div className="sub">{r.statement}</div></td>
                  <td><b>{r.fabric_name ?? "—"}</b></td>
                  <td className="sub" style={{ maxWidth: 220, whiteSpace: "pre-wrap" }}>{(() => { const s = richText(r.cutter_details); return s ? (s.length > 90 ? s.slice(0, 90) + "…" : s) : "—"; })()}</td>
                  <td>{r.cust_name}</td>
                  <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td>
                  <td className="num">{dshow(r.fabric_order_date)}</td>
                  <td className={`num${late ? " late" : ""}`}>
                    {ed && tab !== "arrived" ? (
                      <form action={fabricStep} className="fl" style={{ flexWrap: "nowrap" }}>
                        <input type="hidden" name="id" value={r.id} /><input type="hidden" name="step" value="expected" />
                        <input className="inp" type="date" name="expected" defaultValue={r.fabric_expected_date ?? ""} style={{ height: 30, width: 140 }} />
                        <button className="btn sm">حفظ</button>
                      </form>
                    ) : dshow(r.fabric_expected_date)}
                    {late ? <Tag tone="er">متأخر</Tag> : null}
                  </td>
                  <td><Money v={r.fabric_cost} /></td>
                  {ed ? <td style={{ whiteSpace: "nowrap" }}>
                    {tab === "todo" ? <form action={fabricStep}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="step" value="ordered" /><button className="btn sm pri">✓ تم الطلب من المورد</button></form> : null}
                    {tab === "ordered" ? <form action={fabricStep}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="step" value="received" /><button className="btn sm gold">✓ وصل القماش</button></form> : null}
                    {tab === "arrived" ? <form action={fabricStep}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="step" value="undo" /><ConfirmButton className="btn sm" message="إرجاعها لطلبيات القماش المنتظرة؟">↺ تراجع</ConfirmButton></form> : null}
                  </td> : null}
                </tr>
              );
            })}</tbody>
          </table></div>
        </div>
      ))}
    </>
  );
}
