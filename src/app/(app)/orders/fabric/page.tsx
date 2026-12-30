import { blockWh } from "@/lib/auth";
import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { OrderSearch } from "@/components/order-search";
import { WhatsAppOrder } from "@/components/whatsapp-order";
import { Empty, Money, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { company, fabricLines, type FabricLine } from "@/lib/data";
import { dshow, today } from "@/lib/format";
import { richText } from "@/lib/rich";
import { fabricStep } from "../actions";

type Tab = "todo" | "ordered" | "arrived";
const TABS: [Tab, string][] = [["todo", "بانتظار الطلب من المورد"], ["ordered", "تم الطلب — بالطريق"], ["arrived", "وصل القماش"]];

/** Fabric orders: every fabric marked «بدنا نطلبه» on an order shows here, grouped by its supplier, until it arrives. */
export default async function FabricOrders({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  await blockWh();
  const me = await requireModule("orders");
  const ed = canEdit(me, "orders");
  const sp = await searchParams;
  const tab: Tab = sp.tab === "ordered" || sp.tab === "arrived" ? sp.tab : "todo";
  const t = today();
  const q = (sp.q ?? "").trim().toLowerCase();
  const co = await company();
  const all = (await fabricLines()).filter((r) => !q || [r.supplier_name, r.supplier_phone, r.fabric_name, r.qty, r.code, r.dealer_ref, r.statement, r.cust_name, richText(r.cutter_details)]
    .some((x) => (x ?? "").toString().toLowerCase().includes(q)));
  const groups: Record<Tab, FabricLine[]> = {
    todo: all.filter((r) => !r.received && !r.order_date),
    ordered: all.filter((r) => !r.received && r.order_date),
    arrived: all.filter((r) => r.received).slice(0, 200),
  };
  const list = groups[tab];
  const bySupplier = new Map<string, FabricLine[]>();
  [...list].sort((a, b) => (a.supplier_name ?? "ي").localeCompare(b.supplier_name ?? "ي", "ar") || (a.code ?? "").localeCompare(b.code ?? ""))
    .forEach((r) => { const k = r.supplier_id ?? ""; bySupplier.set(k, [...(bySupplier.get(k) ?? []), r]); });
  const overdue = groups.ordered.filter((r) => r.expected_date && r.expected_date < t).length;

  return (
    <>
      <PageHead title="طلبيات القماش" sub="كل قماش متعلّم عليه «بدنا نطلبه» بأي طلبية بيظهر هون عند مورده. اطلبه، حدد متى بيوصل، ولما يوصل علّمه «وصل» واكتب تكلفته الفعلية (وبتقدر تعدّلها بعدين من «وصل القماش»). لما يوصل كل قماش الطلبية بتكمل للتصنيع لحالها." />
      <OrderSearch q={sp.q} hidden={{ tab: sp.tab }} placeholder="ابحث باسم المورد أو رقمه أو القماش أو رقم الطلبية أو أي تفصيل…" />
      <SubNav items={TABS.map(([k, l]) => ({ href: `/orders/fabric?tab=${k}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`, label: `${l}${k !== "arrived" && groups[k].length ? ` (${groups[k].length})` : ""}${k === "ordered" && overdue ? " ⚠" : ""}`, on: tab === k }))} />
      {list.length === 0 ? <Empty>{q ? "ما في نتائج للبحث" : tab === "todo" ? "لا يوجد قماش بانتظار الطلب ✓" : tab === "ordered" ? "لا يوجد قماش بالطريق" : "لا يوجد"}</Empty> : [...bySupplier.entries()].map(([sup, rows]) => (
        <div key={sup || "none"} className="card">
          <div className="hd">
            <h2>{rows[0].supplier_name ?? "بدون مورد محدد"}{rows[0].supplier_phone ? <span className="sub num" style={{ fontWeight: 400, marginInlineStart: 8 }}>{rows[0].supplier_phone}</span> : null}</h2>
            <span className="acts"><Tag tone="mu">{rows.length} نوع قماش</Tag><b><Money v={rows.reduce((a, r) => a + r.cost, 0)} /></b>
              {tab === "todo" ? <WhatsAppOrder from={co.whatsapp} phone={rows[0].supplier_whatsapp} editable={ed} label={`واتساب للمورد (${rows.length})`} lines={rows.map((r) => ({ id: r.id, code: r.code, fabric: r.fabric_name, qty: r.qty }))} /> : null}
              {tab !== "arrived" ? <Link href={`/orders/fabric/print?supplier=${sup}&tab=${tab}`} className="btn sm">🖨 ورقة طلب للمورد</Link> : null}</span>
          </div>
          <div className="tw"><table className="fab-t">
            <colgroup><col style={{ width: "14%" }} /><col style={{ width: "11%" }} /><col style={{ width: "6%" }} /><col style={{ width: "17%" }} /><col style={{ width: "10%" }} /><col style={{ width: "8%" }} /><col style={{ width: "8%" }} /><col style={{ width: "12%" }} /><col style={{ width: "9%" }} />{ed ? <col style={{ width: "15%" }} /> : null}</colgroup>
            <thead><tr><th>الطلبية</th><th>نوع القماش</th><th>الكمية</th><th>تفاصيل القصيص</th><th>الوسيط</th><th>تسليم الطلبية</th><th>تاريخ الطلب</th><th>موعد الوصول</th><th>التكلفة</th>{ed ? <th>إجراء</th> : null}</tr></thead>
            <tbody>{rows.map((r) => {
              const late = !r.received && r.expected_date && r.expected_date < t;
              return (
                <tr key={r.id}>
                  <td><Link href={`/orders/${r.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{r.code}</Link><div className="sub">{r.statement}</div></td>
                  <td><b>{r.fabric_name}</b></td><td>{r.qty ?? "—"}</td>
                  <td className="sub" style={{ maxWidth: 220, whiteSpace: "pre-wrap" }}>{(() => { const s = richText(r.cutter_details); return s ? (s.length > 90 ? s.slice(0, 90) + "…" : s) : "—"; })()}</td>
                  <td>{r.cust_name ?? "—"}</td>
                  <td className={`num${r.late ? " late" : ""}`}>{dshow(r.due_date)}</td>
                  <td className="num">{dshow(r.order_date)}</td>
                  <td className={`num${late ? " late" : ""}`}>
                    {ed && tab !== "arrived" ? (
                      <form action={fabricStep} className="fl" style={{ flexWrap: "nowrap" }}>
                        <input type="hidden" name="fid" value={r.id} /><input type="hidden" name="step" value="expected" />
                        <input className="inp" type="date" name="expected" defaultValue={r.expected_date ?? ""} style={{ height: 30, width: "100%", minWidth: 0 }} />
                        <button className="btn sm">حفظ</button>
                      </form>
                    ) : dshow(r.expected_date)}
                    {late ? <Tag tone="er">متأخر</Tag> : null}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {ed && tab === "arrived" ? (
                      <form action={fabricStep} className="fl" style={{ flexWrap: "nowrap" }}>
                        <input type="hidden" name="fid" value={r.id} /><input type="hidden" name="step" value="cost" />
                        <input className="inp num" type="number" name="cost" min="0" step="any" defaultValue={r.cost || ""} placeholder="₪" style={{ height: 30, width: 100 }} />
                        <button className="btn sm" title="تعديل تكلفة القماش">✎ حفظ</button>
                      </form>
                    ) : <Money v={r.cost} />}
                  </td>
                  {ed ? <td style={{ whiteSpace: "nowrap" }}>
                    {tab === "todo" ? <div className="fl" style={{ gap: 4 }}>
                      <WhatsAppOrder from={co.whatsapp} phone={r.supplier_whatsapp} editable={ed} lines={[{ id: r.id, code: r.code, fabric: r.fabric_name, qty: r.qty }]} />
                      <form action={fabricStep}><input type="hidden" name="fid" value={r.id} /><input type="hidden" name="step" value="ordered" /><button className="btn sm pri">✓ تم الطلب</button></form>
                    </div> : null}
                    {tab === "ordered" ? (
                      <form action={fabricStep} className="fl" style={{ flexWrap: "nowrap" }}>
                        <input type="hidden" name="fid" value={r.id} /><input type="hidden" name="step" value="received" />
                        <label className="sub" style={{ display: "flex", alignItems: "center", gap: 4 }}>التكلفة الفعلية
                          <input className="inp num" type="number" name="cost" min="0" step="any" defaultValue={r.cost || ""} placeholder="₪" style={{ height: 30, width: 95 }} /></label>
                        <button className="btn sm gold">✓ وصل القماش</button>
                      </form>
                    ) : null}
                    {tab === "arrived" ? <form action={fabricStep}><input type="hidden" name="fid" value={r.id} /><input type="hidden" name="step" value="undo" /><ConfirmButton className="btn sm" message="إرجاعه لطلبيات القماش المنتظرة؟">↺ تراجع</ConfirmButton></form> : null}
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
