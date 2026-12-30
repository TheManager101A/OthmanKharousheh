import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { ChequesForm } from "@/components/cheques-form";
import { PaymentForm } from "@/components/payment-form";
import { ChequeTag, Empty, Kpi, Money, StageTag, Tag, TicketTag } from "@/components/ui";
import { canAppr, canEdit, canView, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, today, ono } from "@/lib/format";
import { LOCATIONS, PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { deleteCustomer, updateCustomer } from "../actions";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("customers");
  const { id } = await params;
  const sb = await db();
  const { data: c } = await sb.from("kh_customers").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [o, p, tk] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("customer_id", id).order("order_date", { ascending: false }),
    sb.from("kh_payments").select("*").eq("customer_id", id).order("paid_on", { ascending: false }),
    canView(me, "support") ? sb.from("kh_tickets").select("id, no, title, status").eq("customer_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] as { id: string; no: number; title: string; status: string }[] }),
  ]);
  const orders = ((o.data ?? []) as OrderRow[]).filter((x) => !x.cancelled);
  const pays = p.data ?? [];
  const byOrder = (oid: string) => pays.filter((x) => x.order_id === oid && x.cheque_status !== "bounced");
  const methods = (oid: string) => [...new Set(byOrder(oid).map((x) => PAY_METHODS[x.method]))].join("، ") || "—";
  const chequesOpen = (oid: string | null) => pays.filter((x) => x.method === "cheque" && (oid ? x.order_id === oid : true) && ["pending", "deposited"].includes(x.cheque_status ?? "")).reduce((a, x) => a + Number(x.amount), 0);
  const total = orders.reduce((a, x) => a + Number(x.sale_price) + Number(x.transport_total), 0);
  const cash = pays.filter((x) => x.method !== "cheque").reduce((a, x) => a + Number(x.amount), 0);
  const chq = chequesOpen(null);
  const chqCleared = pays.filter((x) => x.method === "cheque" && x.cheque_status === "cleared").reduce((a, x) => a + Number(x.amount), 0);
  const balance = total - cash - chq - chqCleared;
  const ed = canEdit(me, "customers");
  const canPay = canEdit(me, "orders") || canEdit(me, "fin");
  const t = today();
  const openOrders = orders.filter((x) => x.remaining > 0).map((x) => ({ id: x.id, label: `${ono(x)} — ${x.statement ?? ""} — باقي ${Math.round(x.remaining)} ₪` }));

  return (
    <>
      <div className="ph">
        <div><h1>{c.name}</h1><p>{c.phone ?? ""}{c.phone2 ? ` · ${c.phone2}` : ""} · {c.city ?? ""}{c.address ? ` · ${c.address}` : ""}</p></div>
        <div className="acts">
          <Link href={`/customers/${id}/statement`} className="btn gold">📄 كشف حساب شهري (مقاصة)</Link>
          {canEdit(me, "orders") ? <Link href="/orders/new" className="btn pri">＋ طلبية</Link> : null}
          {canView(me, "support") ? <Link href={`/support?customer=${id}`} className="btn">🎧 طلبية دعم فني</Link> : null}
        </div>
      </div>

      <div className="kpis">
        <Kpi label="الطلبيات" value={orders.length} />
        <Kpi label="التكلفة (طلبيات + نقل)" value={<Money v={total} />} />
        <Kpi label="مدفوع نقداً / تحويل / بطاقة" value={<Money v={cash} />} />
        <Kpi label="شيكات محصّلة" value={<Money v={chqCleared} />} />
        <Kpi label="شيكات بانتظار الصرف" value={<Money v={chq} />} />
        <Kpi label="الباقي غير المغطى" value={<Money v={balance} />} alert={balance >= 1} />
      </div>

      <div className="card">
        <h2>الطلبيات وحساب كل وحدة</h2>
        {orders.length === 0 ? <Empty>لا طلبيات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>البيان</th><th>المرحلة / المكان</th><th>سعر الطلبية</th><th>النقل</th><th>المدفوع</th><th>طريقة الدفع</th><th>منها شيكات معلّقة</th><th>الباقي</th><th>الكفالة</th></tr></thead>
            <tbody>{orders.map((x) => (
              <tr key={x.id}>
                <td><Link href={`/orders/${x.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(x)}</Link><div className="sub num">{dshow(x.order_date)}</div></td>
                <td>{x.statement}</td>
                <td><StageTag stage={x.stage} /><div style={{ marginTop: 3 }}><Tag tone={LOCATIONS[x.location]?.tone ?? "mu"}>{LOCATIONS[x.location]?.label}</Tag></div></td>
                <td><Money v={x.sale_price} /></td>
                <td>{Number(x.transport_total) ? <Money v={x.transport_total} /> : "—"}</td>
                <td><Money v={x.paid} /></td>
                <td>{methods(x.id)}</td>
                <td>{chequesOpen(x.id) ? <Money v={chequesOpen(x.id)} /> : "—"}</td>
                <td><b><Money v={x.remaining} className={x.remaining >= 1 ? "late" : ""} /></b></td>
                <td>{x.warranty_until ? <Tag tone={x.warranty_until >= t ? "ok" : "er"}>{x.warranty_until >= t ? `حتى ${dshow(x.warranty_until)}` : "انتهت"}</Tag> : <span className="sub">بعد التسليم</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>الدفعات والشيكات</h2>
          {pays.length === 0 ? <span className="sub">لا دفعات</span> : (
            <div className="tw"><table>
              <thead><tr><th>التاريخ</th><th>الطلبية</th><th>الطريقة</th><th>تفاصيل الشيك</th><th>المبلغ</th></tr></thead>
              <tbody>{pays.map((x) => (
                <tr key={x.id}><td className="num">{dshow(x.paid_on)}</td><td className="num">{orders.find((r) => r.id === x.order_id)?.dealer_ref ?? orders.find((r) => r.id === x.order_id)?.code ?? "على الحساب"}</td>
                  <td>{PAY_METHODS[x.method]}{x.note ? <div className="sub">{x.note}</div> : null}</td>
                  <td>{x.method === "cheque" ? <>{x.cheque_no ? <span className="num">#{x.cheque_no}</span> : null} {x.cheque_bank ?? ""} {x.cheque_due ? <span className="sub num">استحقاق {dshow(x.cheque_due)}</span> : null} <ChequeTag s={x.cheque_status ?? "pending"} /></> : "—"}</td>
                  <td><b><Money v={x.amount} /></b></td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {canPay || ed ? <div className="card"><h2>🧾 إدخال شيكات</h2><ChequesForm customerId={id} orders={openOrders} /></div> : null}
          {canPay ? <details className="card"><summary style={{ cursor: "pointer", fontWeight: 700 }}>＋ دفعة نقد / تحويل / بطاقة</summary><PaymentForm customerId={id} todayStr={t} orders={openOrders} /></details> : null}
        </div>
      </div>

      {canView(me, "support") && (tk.data ?? []).length ? (
        <div className="card"><h2>طلبيات الدعم الفني</h2>
          {(tk.data ?? []).map((k) => <Link key={k.id} href={`/support/${k.id}`} className="rowb"><span>#{k.no} {k.title}</span><TicketTag s={k.status} /></Link>)}
        </div>
      ) : null}

      {ed ? (
        <details className="card"><summary style={{ cursor: "pointer", fontWeight: 700 }}>✎ تعديل بيانات الزبون</summary>
          <ActionForm action={updateCustomer}>
            <input type="hidden" name="id" value={id} />
            <div className="frm">
              <label className="fld">الاسم<input className="inp" name="name" defaultValue={c.name} required /></label>
              <label className="fld">الهاتف<input className="inp" name="phone" defaultValue={c.phone ?? ""} dir="ltr" /></label>
              <label className="fld">هاتف آخر<input className="inp" name="phone2" defaultValue={c.phone2 ?? ""} dir="ltr" /></label>
              <label className="fld">المدينة<input className="inp" name="city" defaultValue={c.city ?? ""} /></label>
              <label className="fld">العنوان<input className="inp" name="address" defaultValue={c.address ?? ""} /></label>
              <label className="fld full">ملاحظات<textarea name="notes" defaultValue={c.notes ?? ""} /></label>
            </div>
            <Submit>حفظ</Submit>
          </ActionForm>
          {canAppr(me, "customers") ? <form action={deleteCustomer}><input type="hidden" name="id" value={id} /><ConfirmButton message="حذف الزبون؟ طلبياته بتضل محفوظة بدون ربط.">🗑 حذف الزبون</ConfirmButton></form> : null}
        </details>
      ) : null}
    </>
  );
}
