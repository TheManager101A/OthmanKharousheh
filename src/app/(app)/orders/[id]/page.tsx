import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { FlagCell, UrgentCell } from "@/components/order-cells";
import { PaymentForm } from "@/components/payment-form";
import { StageMover } from "@/components/stage-mover";
import { ChequeTag, Money, StageTag, Tag, TicketTag } from "@/components/ui";
import { canAppr, canEdit, canView, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, dtshow, today } from "@/lib/format";
import { FLAG_COLS, LOCATIONS, MAIN_FLAGS, PAY_METHODS, STAGES } from "@/lib/meta";
import { cleanRich } from "@/lib/rich";
import { db } from "@/lib/supabase/server";
import { addNote, deleteOrder, setField } from "../actions";

const FLOW: string[] = ["new", "fabric_wait", "production", "ready", "loaded", "sold"];

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; edited?: string }> }) {
  const me = await requireModule("orders");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  const [pays, log, tickets] = await Promise.all([
    sb.from("kh_payments").select("*").eq("order_id", id).order("paid_on"),
    sb.from("kh_order_log").select("*").eq("order_id", id).order("created_at", { ascending: false }).limit(100),
    canView(me, "support") ? sb.from("kh_tickets").select("id, no, title, status").eq("order_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] as { id: string; no: number; title: string; status: string }[] }),
  ]);
  const ed = canEdit(me, "orders");
  const si = FLOW.indexOf(o.stage);
  const t = today();
  const cancelAction = async () => { "use server"; await setField(id, "cancelled", String(!o.cancelled)); };
  const Field = ({ l, v, cls }: { l: string; v: React.ReactNode; cls?: string }) => <div className="fld">{l}<b className={cls} style={{ color: "var(--tx)", fontWeight: 600 }}>{v ?? "—"}</b></div>;

  return (
    <>
      {sp.created ? <div className="msg-ok">✓ أُنشئت الطلبية {o.code}. طلبية النجار والقصيص نزلت بسلة الطباعة الخاصة فيهم.</div> : null}
      {sp.edited ? <div className="msg-ok">✓ تم حفظ التعديل وتسجيله بسجل الطلبية.</div> : null}
      <div className="ph">
        <div>
          <h1 className="num" style={{ textAlign: "start" }}>{o.code} <span className="sub">#{o.no}</span></h1>
          <p>{o.statement} · {o.cust_name ?? "بدون عميل"}{o.cust_phone ? ` · ${o.cust_phone}` : ""}</p>
        </div>
        <div className="acts">
          <StageTag stage={o.stage} /><Tag tone={LOCATIONS[o.location]?.tone ?? "mu"}>{LOCATIONS[o.location]?.label}</Tag>{o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}{o.late ? <Tag tone="er">متأخرة ⚠</Tag> : null}
          {o.warranty_until ? <Tag tone={o.warranty_until >= t ? "ok" : "er"}>{o.warranty_until >= t ? `كفالة حتى ${dshow(o.warranty_until)}` : "انتهت الكفالة"}</Tag> : null}
          {ed ? <Link href={`/orders/${id}/edit`} className="btn gold">✎ تعديل الطلبية</Link> : null}
          <Link href={`/orders/${id}/print`} className="btn pri">🧾 الفاتورة</Link>
          {canView(me, "support") ? <Link href={`/support/new?order=${id}`} className="btn">🎧 طلبية دعم فني</Link> : null}
        </div>
      </div>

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
          <div className="card">
            <h2>صاحب الطلبية</h2>
            <div className="frm">
              <Field l="اسم العميل" v={o.customer_id && canView(me, "customers") ? <Link href={`/customers/${o.customer_id}`} style={{ color: "var(--br)" }}>{o.cust_name}</Link> : o.cust_name} />
              <Field l="الهاتف" v={o.cust_phone ? <a href={`tel:${o.cust_phone}`} className="num">{o.cust_phone}</a> : "—"} />
              <Field l="المدينة" v={o.cust_city} />
              <Field l="العنوان" v={o.cust_address} />
            </div>
          </div>
          <div className="card">
            <h2>بيانات الطلبية</h2>
            <div className="frm">
              <Field l="تاريخ الطلبية" v={dshow(o.order_date)} cls="num" />
              <Field l="البيان" v={o.statement} />
              <Field l="موعد التسليم" v={dshow(o.due_date)} cls={`num${o.late ? " late" : ""}`} />
              <Field l="تاريخ التحميل" v={dshow(o.load_date)} cls="num" />
              <Field l="تاريخ البيع" v={dshow(o.sale_date)} cls="num" />
              <Field l="مكان الطلبية" v={LOCATIONS[o.location]?.label} />
              <Field l="موعد التسليم المتفق" v={dshow(o.delivery_appt)} cls="num" />
              <Field l="تاريخ التسليم للزبون" v={dshow(o.delivered_at)} cls="num" />
              <Field l="الكفالة حتى" v={dshow(o.warranty_until)} cls="num" />
            </div>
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
            {o.notes ? <div className="sub">ملاحظات: {o.notes}</div> : null}
          </div>
          <div className="card">
            <h2>القماش</h2>
            <div className="frm">
              <Field l="نوع القماش" v={o.fabric_name} />
              <Field l="مورد القماش" v={o.supplier_name} />
              <Field l="متوفر؟" v={o.fabric_available === "yes" ? <Tag tone="ok">متوفر</Tag> : o.fabric_available === "no" ? <Tag tone="er">غير متوفر</Tag> : "—"} />
              {o.fabric_available === "no" ? <Field l="تاريخ طلب القماش" v={dshow(o.fabric_order_date)} cls="num" /> : null}
              {o.fabric_available === "no" ? <Field l="موعد الوصول المتوقع" v={dshow(o.fabric_expected_date)} cls="num" /> : null}
              <Field l="تكلفة القماش" v={<Money v={o.fabric_cost} />} />
            </div>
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
            <div className="rowb"><b>سعر بيع الطلبية</b><b><Money v={o.sale_price} /></b></div>
            <div className="rowb"><span className="sub">تكلفة الخشب المتوقعة</span><Money v={o.wood_cost} /></div>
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
              <form action={cancelAction}><button className="btn dng" style={{ width: "100%" }}>{o.cancelled ? "↺ إلغاء الإلغاء" : "⨯ إلغاء الطلبية"}</button></form>
              {canAppr(me, "orders") ? <form action={deleteOrder}><input type="hidden" name="id" value={id} /><ConfirmButton className="btn dng" message="حذف الطلبية نهائياً مع سجلها؟ لا يمكن التراجع.">🗑 حذف نهائي</ConfirmButton></form> : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
