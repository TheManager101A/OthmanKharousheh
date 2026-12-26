import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { FlagCell, UrgentCell } from "@/components/order-cells";
import { PaymentForm } from "@/components/payment-form";
import { StageMover } from "@/components/stage-mover";
import { ChequeTag, Money, StageTag, Tag, TicketTag } from "@/components/ui";
import { canAppr, canEdit, canView, isWh, requireModule } from "@/lib/auth";
import { WhOrderView } from "@/components/wh-order-view";
import type { OrderRow } from "@/lib/data";
import { dshow, dtshow, today } from "@/lib/format";
import { FLAG_COLS, LOCATIONS, MAIN_FLAGS, PAY_METHODS, STAGES } from "@/lib/meta";
import { cleanRich } from "@/lib/rich";
import { db } from "@/lib/supabase/server";
import { addNote, approveOrder, decideEdit, deleteOrder, holdOrder, saveNotes, seeNotes, setField } from "../actions";

const FLOW: string[] = ["new", "fabric_wait", "production", "ready", "loaded", "sold"];


export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; edited?: string }> }) {
  const me = await requireModule("orders");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  if (isWh(me)) {
    const { data: it } = await sb.from("kh_order_items").select("name, spec, qty").eq("order_id", id).eq("kind", "item").order("sort");
    return <WhOrderView o={o} options={(it ?? []) as { name: string; spec: string | null; qty: number }[]} />;
  }
  const isGm = me.role === "gm";
  const [pays, log, tickets, lines, fabrics, notes, edits] = await Promise.all([
    sb.from("kh_payments").select("*").eq("order_id", id).order("paid_on"),
    sb.from("kh_order_log").select("*").eq("order_id", id).order("created_at", { ascending: false }).limit(100),
    canView(me, "support") ? sb.from("kh_tickets").select("id, no, title, status").eq("order_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] as { id: string; no: number; title: string; status: string }[] }),
    sb.from("kh_order_items").select("kind, name, spec, price, qty").eq("order_id", id).order("sort"),
    sb.from("kh_order_fabrics").select("*, kh_suppliers(name)").eq("order_id", id).order("sort"),
    sb.from("kh_order_notes").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    sb.from("kh_order_edits").select("*").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  const options = (lines.data ?? []).filter((x) => x.kind === "item");
  const priceLines = (lines.data ?? []).filter((x) => x.kind === "price");
  const ed = canEdit(me, "orders");
  const si = FLOW.indexOf(o.stage);
  const t = today();
  const cancelAction = async () => { "use server"; await setField(id, "cancelled", String(!o.cancelled)); };
  const Field = ({ l, v, cls }: { l: string; v: React.ReactNode; cls?: string }) => <div className="fld">{l}<b className={cls} style={{ color: "var(--tx)", fontWeight: 600 }}>{v ?? "—"}</b></div>;

  return (
    <>
      {sp.created ? <div className="msg-ok">✓ أُنشئت الطلبية {o.code}.{o.approved ? " طلبية النجار والقصيص نزلت بسلة الطباعة الخاصة فيهم." : " راحت للمدير للموافقة."}</div> : null}
      {sp.edited ? <div className="msg-ok">✓ تم حفظ التعديل وتسجيله مع سببه{isGm ? "." : "، وراح إشعار للمدير للموافقة."}</div> : null}
      <div className="ph">
        <div>
          <h1 className="num" style={{ textAlign: "start" }}>{o.code}</h1>
          <p>{o.statement} · الوسيط: {o.cust_name ?? "—"}{o.dealer_ref ? ` · رقم الطلبية حسب المصدر: ${o.dealer_ref}` : ""}</p>
        </div>
        <div className="acts">
          <StageTag stage={o.stage} /><Tag tone={LOCATIONS[o.location]?.tone ?? "mu"}>{LOCATIONS[o.location]?.label}</Tag>{o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}{o.late ? <Tag tone="er">متأخرة ⚠</Tag> : null}
          {o.warranty_until ? <Tag tone={o.warranty_until >= t ? "ok" : "er"}>{o.warranty_until >= t ? `كفالة حتى ${dshow(o.warranty_until)}` : "انتهت الكفالة"}</Tag> : null}
          {ed ? <Link href={`/orders/${id}/edit`} className="btn gold">✎ تعديل الطلبية</Link> : null}
          <Link href={`/orders/${id}/print`} className="btn pri">🧾 الفاتورة</Link>
          {canView(me, "support") ? <Link href={`/support/new?order=${id}`} className="btn">🎧 طلبية دعم فني</Link> : null}
        </div>
      </div>

      {!o.approved && !o.cancelled ? (
        <div className="hold-box" style={{ background: "var(--wnb)", color: "var(--wn)", borderColor: "#e8d4a8" }}>
          <div><b>⏳ الطلبية بانتظار موافقة المدير</b><div>ما بتنزل للمنجرة وطلبيات النجار والقصيص والقماش إلا بعد موافقته.</div></div>
          {isGm ? <span className="acts">
            <form action={approveOrder}><input type="hidden" name="id" value={id} /><input type="hidden" name="ok" value="1" /><button className="btn pri">✓ موافقة</button></form>
            <form action={approveOrder}><input type="hidden" name="id" value={id} /><input type="hidden" name="ok" value="0" /><ConfirmButton className="btn dng" message="رفض الطلبية؟ رح تتحوّل لملغية.">✕ رفض</ConfirmButton></form>
          </span> : null}
        </div>
      ) : null}
      {o.on_hold ? (
        <div className="hold-box">
          <div><b>⏸ الطلبية واقفة</b><div>السبب: {o.hold_reason ?? "—"}</div><div className="sub" style={{ textAlign: "start" }}>{o.hold_by ?? ""}{o.hold_at ? ` · ${dtshow(o.hold_at)}` : ""}</div></div>
          {ed ? <ActionForm action={holdOrder}><input type="hidden" name="id" value={id} /><input type="hidden" name="on" value="0" /><Submit className="btn pri">▶ إرجاع الطلبية للشغل</Submit></ActionForm> : null}
        </div>
      ) : null}
      {(notes.data ?? []).length ? (
        <div className="card note-box">
          <div className="hd"><h2>🎧 ملاحظات الدعم الفني {o.notes_unseen ? <Tag tone="er">{o.notes_unseen} جديدة</Tag> : null}</h2>
            {ed && o.notes_unseen ? <form action={seeNotes}><input type="hidden" name="id" value={id} /><button className="btn sm">✓ تمت المشاهدة</button></form> : null}</div>
          {(notes.data ?? []).map((n) => <div key={n.id} className={`note${n.seen_at ? "" : " new"}`}><div>{n.body}</div><span className="sub">{n.by_name ?? ""} · {dtshow(n.created_at)}{n.seen_at ? ` · شافها ${n.seen_by ?? ""}` : ""}</span></div>)}
        </div>
      ) : null}
      {(edits.data ?? []).length ? (
        <div className="card">
          <div className="hd"><h2>✎ سجل التعديلات</h2>{o.edits_pending ? <Tag tone="wn">{o.edits_pending} بانتظار موافقة المدير</Tag> : null}</div>
          <div className="tw"><table>
            <thead><tr><th>التاريخ</th><th>سبب التعديل</th><th>عدّلها</th><th>موافقة المدير</th>{isGm ? <th></th> : null}</tr></thead>
            <tbody>{(edits.data ?? []).map((e) => (
              <tr key={e.id}><td className="num">{dtshow(e.created_at)}</td><td style={{ whiteSpace: "pre-wrap" }}>{e.reason}</td><td>{e.by_name ?? "—"}</td>
                <td>{e.status === "pend" ? <Tag tone="wn">بانتظار</Tag> : e.status === "ok" ? <Tag tone="ok">وافق{e.decided_by ? ` — ${e.decided_by}` : ""}</Tag> : <><Tag tone="er">ما وافق{e.decided_by ? ` — ${e.decided_by}` : ""}</Tag>{e.revert_note ? <div className="sub">↩ {e.revert_note}</div> : null}</>}</td>
                {isGm ? <td style={{ whiteSpace: "nowrap" }}>{e.status === "pend" ? <span className="acts">
                  <form action={decideEdit}><input type="hidden" name="id" value={id} /><input type="hidden" name="edit" value={e.id} /><input type="hidden" name="ok" value="1" /><button className="btn sm pri">موافقة</button></form>
                  <form action={decideEdit}><input type="hidden" name="id" value={id} /><input type="hidden" name="edit" value={e.id} /><input type="hidden" name="ok" value="0" /><button className="btn sm dng" title="بيرجّع القيم القديمة للطلبية">رفض وإرجاع</button></form>
                </span> : null}</td> : null}
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      ) : null}
      <div className="steps">{FLOW.map((k, i) => <span key={k} className={o.cancelled ? "" : i < si ? "done" : i === si ? "on" : ""}>{STAGES.find((s) => s.key === k)!.label}</span>)}</div>

      <div className="card">
        <div className="hd"><h2>حالة الطلبية</h2>{ed ? <div style={{ minWidth: 260 }}><StageMover id={id} stage={o.stage} /></div> : null}</div>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
          {FLAG_COLS.filter((c) => MAIN_FLAGS.includes(c.key)).map((c) => (
            <label key={c.key} className="fld">{c.label}
              <FlagCell id={id} field={c.key} kind={c.kind} value={String(o[c.key as keyof OrderRow])} editable={ed || (c.key === "loaded" && (canEdit(me, "inv") || canEdit(me, "deliv")))} />
            </label>
          ))}
          <label className="fld">مستعجلة<UrgentCell id={id} value={o.urgent} editable={ed} /></label>
        </div>
      </div>

      <div className="grid g21">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div className="grid g2">
            <div className="card">
              <h2>الوسيط (التاجر)</h2>
              <div className="frm">
                <Field l="الاسم" v={o.customer_id && canView(me, "customers") ? <Link href={`/customers/${o.customer_id}`} style={{ color: "var(--br)" }}>{o.cust_name}</Link> : o.cust_name} />
                <Field l="الهاتف" v={o.cust_phone ? <a href={`tel:${o.cust_phone}`} className="num">{o.cust_phone}</a> : "—"} />
                <Field l="رقم الطلبية حسب المصدر" v={o.dealer_ref} cls="num" />
              </div>
            </div>
            <div className="card">
              <h2>الزبون (التوصيل)</h2>
              <div className="frm">
                <Field l="الاسم" v={o.end_name} />
                <Field l="الهاتف" v={o.end_phone ? <a href={`tel:${o.end_phone}`} className="num">{o.end_phone}</a> : "—"} />
                {o.end_phone2 ? <Field l="هاتف ثاني" v={<a href={`tel:${o.end_phone2}`} className="num">{o.end_phone2}</a>} /> : null}
                <Field l="أجرة الشوفير" v={o.driver_fee ? <Money v={o.driver_fee} /> : "—"} />
                <div className="fld full">العنوان<b style={{ color: "var(--tx)", fontWeight: 600, whiteSpace: "pre-wrap" }}>{[o.end_city, o.end_address].filter(Boolean).join("\n") || "—"}{o.end_location ? <> {/^https?:/.test(o.end_location) ? <a href={o.end_location} target="_blank" rel="noopener" style={{ color: "var(--br)", display: "block" }}>📍 فتح الموقع</a> : o.end_location}</> : null}</b></div>
              </div>
              {o.delivery_notes ? <div style={{ background: "#f8ebd0", borderRadius: 10, padding: "8px 12px", whiteSpace: "pre-wrap" }}><b>🚚 ملاحظات للشوفير ومخزن الداخل:</b> {o.delivery_notes}</div> : null}
            </div>
          </div>
          <div className="card">
            <h2>بيانات الطلبية</h2>
            <div className="frm">
              <Field l="تاريخ الطلبية" v={dshow(o.order_date)} cls="num" />
              <Field l="البيان الرئيسي" v={o.statement} />
              <Field l="الكمية" v={o.qty} cls="num" />
              <Field l="موعد التسليم" v={dshow(o.due_date)} cls={`num${o.late ? " late" : ""}`} />
              <Field l="تاريخ التحميل" v={dshow(o.load_date)} cls="num" />
              <Field l="تاريخ البيع" v={dshow(o.sale_date)} cls="num" />
              <Field l="مكان الطلبية" v={LOCATIONS[o.location]?.label} />
              <Field l="موعد التسليم المتفق" v={dshow(o.delivery_appt)} cls="num" />
              <Field l="تاريخ التسليم للزبون" v={dshow(o.delivered_at)} cls="num" />
              <Field l="الكفالة حتى" v={dshow(o.warranty_until)} cls="num" />
            </div>
            {(() => {
              const st = o.cancelled && !o.approved ? "no" : o.approved ? "ok" : "wait";
              const [bg, fg] = { ok: ["#e3f1ea", "#2f7d5b"], wait: ["#f8ebd0", "#9a6a15"], no: ["#f6e3e3", "#a33a3a"] }[st];
              return (
                <div role="status" className="rowb" style={{ background: bg, color: fg, border: `1px solid ${fg}33`, borderRadius: 12, padding: "10px 14px", fontWeight: 700, flexWrap: "wrap", gap: 8 }}>
                  <span>موافقة المدير: {st === "ok" ? `✓ تمت الموافقة${o.approved_by ? ` — ${o.approved_by}` : ""}${o.approved_at ? ` · ${dtshow(o.approved_at)}` : ""}` : st === "wait" ? "⏳ بانتظار موافقة المدير" : "✕ المدير رفض الطلبية"}</span>
                  {st === "wait" && isGm && ed ? <Link href={`/orders/${id}/edit`} className="btn sm pri">🌐 ترجمة وإكمال الطلبية</Link> : null}
                </div>
              );
            })()}
            {o.details_he || o.details ? (
              <div className="grid g2">
                <div lang="he" style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, background: "#fff" }}>
                  <b>📝 الطلبية بالعبري</b>
                  {o.details_he ? <div className="rich" style={{ marginTop: 8 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.details_he) }} /> : <div className="sub">—</div>}
                </div>
                <div style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, background: "#fff" }}>
                  <b>🌐 ترجمة الطلبية</b>
                  {o.details ? <div className="rich" style={{ marginTop: 8 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.details) }} /> : <div className="sub">لسا ما انترجمت</div>}
                </div>
              </div>
            ) : null}
            {options.length ? (
              <div className="tw"><table><thead><tr><th>خيارات إضافية مع الطلبية</th><th>الكمية</th><th>المواصفات</th></tr></thead>
                <tbody>{options.map((x, i) => <tr key={i}><td><b>＋ {x.name}</b></td><td className="num">{x.qty ?? 1}</td><td>{x.spec ?? "—"}</td></tr>)}</tbody></table></div>
            ) : null}
            <div className="grid g2">
              <div style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, background: "#fff" }}>
                <div className="rowb"><b>🪚 طلبية النجار</b>{o.carpenter_details || o.carpenter_drawing ? (o.carp_printed_at ? <Tag tone="ok">طُبعت {dshow(o.carp_printed_at.slice(0, 10))}</Tag> : <Tag tone="wn">بسلة الطباعة</Tag>) : null}</div>
                {o.carpenter_details ? <div className="rich" style={{ marginTop: 8 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.carpenter_details) }} /> : <div className="sub">—</div>}
                {o.carpenter_drawing ? <img src={o.carpenter_drawing} alt="رسم النجار" className="drawing" style={{ marginTop: 8 }} /> : null}
              </div>
              <div style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, background: "#fff" }}>
                <div className="rowb"><b>✂️ طلبية القصيص</b>{o.cutter_details || o.cutter_drawing ? (o.cut_printed_at ? <Tag tone="ok">طُبعت {dshow(o.cut_printed_at.slice(0, 10))}</Tag> : <Tag tone="wn">بسلة الطباعة</Tag>) : null}</div>
                {o.cutter_details ? <div className="rich" style={{ marginTop: 8 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.cutter_details) }} /> : <div className="sub">—</div>}
                {o.cutter_drawing ? <img src={o.cutter_drawing} alt="رسم القصيص" className="drawing" style={{ marginTop: 8 }} /> : null}
              </div>
            </div>
            {isGm ? (
              <ActionForm action={saveNotes}>
                <input type="hidden" name="id" value={id} />
                <label className="fld">ملاحظات الطلبية (للمدير)<textarea name="notes" rows={8} style={{ minHeight: 180 }} defaultValue={o.notes ?? ""} placeholder="بتقدر تعدّلها بأي وقت" /></label>
                <Submit className="btn">حفظ الملاحظات</Submit>
              </ActionForm>
            ) : null}
          </div>
          <div className="card">
            <h2>القماش</h2>
            {(fabrics.data ?? []).length ? (
              <div className="tw"><table>
                <thead><tr><th>نوع القماش</th><th>المورد</th><th>الكمية</th><th>الحالة</th><th>طلبه</th><th>بيوصل</th><th>التكلفة</th></tr></thead>
                <tbody>{(fabrics.data ?? []).map((f) => (
                  <tr key={f.id}><td><b>{f.fabric_name}</b></td><td>{(f.kh_suppliers as { name: string } | null)?.name ?? "—"}</td><td>{f.qty ?? "—"}</td>
                    <td>{f.available === "yes" ? <Tag tone="ok">متوفر</Tag> : f.received ? <Tag tone="ok">وصل</Tag> : f.order_date ? <Tag tone="wn">انطلب</Tag> : <Tag tone="er">لسا ما انطلب</Tag>}</td>
                    <td className="num">{dshow(f.order_date)}</td><td className="num">{dshow(f.expected_date)}</td><td><Money v={f.cost} /></td></tr>
                ))}</tbody>
              </table></div>
            ) : o.fabric_name ? (
              <div className="frm">
                <Field l="نوع القماش" v={o.fabric_name} />
                <Field l="مورد القماش" v={o.supplier_name} />
                <Field l="متوفر؟" v={o.fabric_available === "yes" ? <Tag tone="ok">متوفر</Tag> : o.fabric_available === "no" ? <Tag tone="er">غير متوفر</Tag> : "—"} />
                <Field l="تكلفة القماش" v={<Money v={o.fabric_cost} />} />
              </div>
            ) : <span className="sub">ما في قماش لهالطلبية</span>}
          </div>
          <div className="card">
            <h2>السجل والملاحظات</h2>
            <ActionForm action={addNote} resetOnOk>
              <input type="hidden" name="id" value={id} />
              <div className="fl"><input className="inp" style={{ flex: 1 }} name="text" placeholder="اكتب ملاحظة أو متابعة…" /><Submit className="btn">إضافة</Submit></div>
            </ActionForm>
            <div className="timeline">
              {(log.data ?? []).map((l) => <div key={l.id}><b>{l.staff_name}</b> <span className="sub num">{dtshow(l.created_at)}</span><div>{l.text}</div></div>)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div className="card" style={{ background: "var(--side)" }}>
            <h2>تفاصيل السعر</h2>
            {Number(o.driver_fee) ? <div className="rowb"><span className="sub">أجرة الشوفير (مصروف)</span><Money v={o.driver_fee ?? 0} /></div> : null}
            {priceLines.map((p, i) => <div key={i} className="rowb"><span>{p.name}</span><Money v={p.price} /></div>)}
            <div className="rowb"><b>{priceLines.length ? "المجموع (Total)" : "سعر بيع الطلبية"}</b><b><Money v={o.sale_price} /></b></div>
            {Number(o.wood_cost) ? <div className="rowb"><span className="sub">تكلفة الخشب المتوقعة</span><Money v={o.wood_cost} /></div> : null}
            <div className="rowb"><span className="sub">تكلفة القماش</span><Money v={o.fabric_cost} /></div>
            <div className="rowb"><span>الربح المتوقع</span><b style={{ color: o.expected_profit < 0 ? "var(--er)" : "var(--ok)" }}><Money v={o.expected_profit} /></b></div>
            <hr className="sep" />
            {Number(o.transport_total) ? <div className="rowb"><span className="sub">سعر النقل (مقاصة)</span><Money v={o.transport_total} /></div> : null}
            <div className="rowb"><span>المدفوع</span><Money v={o.paid} /></div>
            <div className="rowb" style={{ background: "#fff", borderRadius: 10, padding: "8px 12px" }}><b>المتبقي</b><b style={{ color: o.remaining > 0 ? "var(--er)" : "var(--ok)" }}><Money v={o.remaining} /></b></div>
          </div>
          <div className="card">
            <h2>الدفعات</h2>
            {(pays.data ?? []).length === 0 ? <span className="sub">لا دفعات</span> : (pays.data ?? []).map((p) => (
              <div key={p.id} className="rowb" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
                <span>{dshow(p.paid_on)} · {PAY_METHODS[p.method]}{p.cheque_no ? ` #${p.cheque_no}` : ""} {p.cheque_status ? <ChequeTag s={p.cheque_status} /> : null}{p.note ? <span className="sub"> · {p.note}</span> : null}</span>
                <b><Money v={p.amount} /></b>
              </div>
            ))}
            {(canEdit(me, "orders") || canEdit(me, "fin")) ? <details className="box"><summary>＋ تسجيل دفعة</summary><div style={{ marginTop: 10 }}><PaymentForm orderId={id} customerId={o.customer_id} remaining={o.remaining} todayStr={t} /></div></details> : null}
          </div>
          {canView(me, "support") ? (
            <div className="card">
              <div className="hd"><h2>طلبيات الدعم الفني</h2><Link href={`/support/new?order=${id}`} className="btn sm">＋</Link></div>
              {(tickets.data ?? []).length === 0 ? <span className="sub">لا يوجد</span> : (tickets.data ?? []).map((k) => (
                <Link key={k.id} href={`/support/${k.id}`} className="rowb"><span>#{k.no} {k.title}</span><TicketTag s={k.status} /></Link>
              ))}
            </div>
          ) : null}
          {ed ? (
            <div className="card">
              <h2>إجراءات</h2>
              <Link href={`/orders/${id}/edit`} className="btn gold">✎ تعديل الطلبية (طلب من الزبون)</Link>
              {!o.on_hold && !o.cancelled && o.stage !== "sold" ? (
                <details className="box"><summary>⏸ إيقاف الطلبية (واقفة)</summary>
                  <ActionForm action={holdOrder}><input type="hidden" name="id" value={id} /><input type="hidden" name="on" value="1" />
                    <label className="fld">سبب التوقف<input className="inp" name="reason" required placeholder="مثال: الزبون طلب تأجيل، بانتظار دفعة…" /></label>
                    <Submit className="btn dng">إيقاف الطلبية</Submit>
                  </ActionForm>
                </details>
              ) : null}
              <form action={cancelAction}><button className="btn dng" style={{ width: "100%" }}>{o.cancelled ? "↺ إلغاء الإلغاء" : "⨯ إلغاء الطلبية"}</button></form>
              {canAppr(me, "orders") ? <form action={deleteOrder}><input type="hidden" name="id" value={id} /><ConfirmButton className="btn dng" message="حذف الطلبية نهائياً مع سجلها؟ لا يمكن التراجع.">🗑 حذف نهائي</ConfirmButton></form> : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
