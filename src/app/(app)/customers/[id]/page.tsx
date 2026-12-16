import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, PrintButton, Submit } from "@/components/forms";
import { PaymentForm } from "@/components/payment-form";
import { ChequeTag, Empty, Money, StageTag, TicketTag } from "@/components/ui";
import { canAppr, canEdit, canView, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, today } from "@/lib/format";
import { PAY_METHODS, REGIONS } from "@/lib/meta";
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
    sb.from("kh_payments").select("*").eq("customer_id", id).order("paid_on"),
    canView(me, "support") ? sb.from("kh_tickets").select("id, no, title, status, created_at").eq("customer_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] as { id: string; no: number; title: string; status: string; created_at: string }[] }),
  ]);
  const orders = (o.data ?? []) as OrderRow[];
  const pays = p.data ?? [];
  // account statement: orders as debit (by order date), payments as credit
  type L = { d: string; t: string; debit: number; credit: number };
  const lines: L[] = [
    ...orders.filter((x) => !x.cancelled).map((x) => ({ d: x.order_date, t: `طلبية ${x.code} — ${x.statement ?? ""}`, debit: Number(x.sale_price), credit: 0 })),
    ...pays.filter((x) => x.cheque_status !== "bounced").map((x) => ({ d: x.paid_on, t: `دفعة ${PAY_METHODS[x.method]}${x.cheque_no ? ` #${x.cheque_no}` : ""}${x.note ? ` — ${x.note}` : ""}`, debit: 0, credit: Number(x.amount) })),
  ].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : b.debit - a.debit));
  let bal = 0;
  const stmt = lines.map((l) => { bal += l.debit - l.credit; return { ...l, bal }; });
  const ed = canEdit(me, "customers");

  return (
    <>
      <div className="ph noprint">
        <div><h1>{c.name}</h1><p>{c.phone ?? ""}{c.phone2 ? ` · ${c.phone2}` : ""} · {c.city ?? ""} · {REGIONS[c.region]?.label}{c.address ? ` · ${c.address}` : ""}</p></div>
        <div className="acts">
          {canEdit(me, "orders") ? <Link href="/orders/new" className="btn pri">＋ طلبية</Link> : null}
          {canView(me, "support") ? <Link href={`/support/new?customer=${id}`} className="btn">🎧 تذكرة دعم</Link> : null}
        </div>
      </div>

      <div className="kpis noprint">
        <div className="kpi"><span>الطلبيات</span><b>{orders.length}</b></div>
        <div className="kpi"><span>مجموع الطلبيات</span><b><Money v={stmt.reduce((a, l) => a + l.debit, 0)} /></b></div>
        <div className="kpi"><span>المدفوع</span><b><Money v={stmt.reduce((a, l) => a + l.credit, 0)} /></b></div>
        <div className={`kpi${bal > 0 ? " alert" : ""}`}><span>الرصيد المستحق</span><b><Money v={bal} /></b></div>
      </div>

      <div className="grid g21">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div className="card noprint">
            <h2>الطلبيات</h2>
            {orders.length === 0 ? <Empty>لا طلبيات</Empty> : (
              <div className="tw"><table><thead><tr><th>الطلبية</th><th>البيان</th><th>التاريخ</th><th>المرحلة</th><th>السعر</th><th>المتبقي</th></tr></thead><tbody>
                {orders.map((x) => <tr key={x.id}><td><Link href={`/orders/${x.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{x.code}</Link></td><td>{x.statement}</td><td className="num">{dshow(x.order_date)}</td><td><StageTag stage={x.stage} /></td><td><Money v={x.sale_price} /></td><td><Money v={x.remaining} /></td></tr>)}
              </tbody></table></div>
            )}
          </div>
          <div className="card">
            <div className="hd"><h2>كشف حساب — {c.name}</h2><span className="noprint"><PrintButton label="🖨 طباعة الكشف" /></span></div>
            {stmt.length === 0 ? <Empty>لا حركات</Empty> : (
              <div className="tw"><table><thead><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead><tbody>
                {stmt.map((l, i) => <tr key={i}><td className="num">{dshow(l.d)}</td><td>{l.t}</td><td>{l.debit ? <Money v={l.debit} /> : "—"}</td><td>{l.credit ? <Money v={l.credit} /> : "—"}</td><td><b><Money v={l.bal} /></b></td></tr>)}
              </tbody></table></div>
            )}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }} className="noprint">
          {(canEdit(me, "orders") || canEdit(me, "fin")) ? (
            <div className="card"><h2>تسجيل دفعة</h2>
              <PaymentForm customerId={id} todayStr={today()} orders={orders.filter((x) => x.remaining > 0).map((x) => ({ id: x.id, label: `${x.code} — متبقي ${Math.round(x.remaining)} ₪` }))} />
            </div>
          ) : null}
          <div className="card"><h2>الدفعات والشيكات</h2>
            {pays.length === 0 ? <span className="sub">لا دفعات</span> : pays.map((x) => <div key={x.id} className="rowb"><span>{dshow(x.paid_on)} · {PAY_METHODS[x.method]} {x.cheque_status ? <ChequeTag s={x.cheque_status} /> : null}</span><Money v={x.amount} /></div>)}
          </div>
          {canView(me, "support") ? (
            <div className="card"><h2>تذاكر الدعم</h2>
              {(tk.data ?? []).length === 0 ? <span className="sub">لا تذاكر</span> : (tk.data ?? []).map((k) => <Link key={k.id} href={`/support/${k.id}`} className="rowb"><span>#{k.no} {k.title}</span><TicketTag s={k.status} /></Link>)}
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
                  <label className="fld">المنطقة<select className="sel" name="region" defaultValue={c.region}><option value="w">الضفة الغربية</option><option value="i">الداخل</option></select></label>
                  <label className="fld">العنوان<input className="inp" name="address" defaultValue={c.address ?? ""} /></label>
                  <label className="fld full">ملاحظات<textarea name="notes" defaultValue={c.notes ?? ""} /></label>
                </div>
                <Submit>حفظ</Submit>
              </ActionForm>
              {canAppr(me, "customers") ? <form action={deleteCustomer}><input type="hidden" name="id" value={id} /><ConfirmButton message="حذف الزبون؟ طلبياته بتضل محفوظة بدون ربط.">🗑 حذف الزبون</ConfirmButton></form> : null}
            </details>
          ) : null}
        </div>
      </div>
    </>
  );
}
