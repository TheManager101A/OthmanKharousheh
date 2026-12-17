"use client";

import { useState } from "react";
import { createTicket } from "@/app/(app)/support/actions";
import { ActionForm, Submit } from "@/components/forms";
import { PRIORITY, TICKET_CATS } from "@/lib/meta";

type O = { id: string; label: string; customer_id: string | null; delivered_at: string | null; warranty_until: string | null };

/** New support request; shows the order's warranty status (one year from delivery to the customer) as soon as an order is chosen. */
export function TicketForm({ customers, orders, staff, meId, todayStr, initOrder, initCustomer }: {
  customers: { id: string; label: string }[]; orders: O[]; staff: { id: string; label: string }[]; meId: string; todayStr: string; initOrder?: string; initCustomer?: string;
}) {
  const [cust, setCust] = useState(initCustomer ?? orders.find((o) => o.id === initOrder)?.customer_id ?? "");
  const [ord, setOrd] = useState(initOrder ?? "");
  const o = orders.find((x) => x.id === ord);
  const list = cust ? orders.filter((x) => x.customer_id === cust) : orders;
  const w = !o ? null : !o.delivered_at ? { t: "الطلبية لسا ما انسلّمت للزبون — الكفالة بتبلش من يوم التسليم", c: "msg-er" } : o.warranty_until! >= todayStr ? { t: `✓ ضمن فترة الكفالة — سارية حتى ${o.warranty_until} (تسليم ${o.delivered_at})`, c: "msg-ok" } : { t: `✕ انتهت الكفالة بتاريخ ${o.warranty_until} (تسليم ${o.delivered_at})`, c: "msg-er" };
  return (
    <ActionForm action={createTicket}>
      <div className="frm">
        <label className="fld">الزبون<select className="sel" name="customer_id" value={cust} onChange={(e) => { setCust(e.target.value); setOrd(""); }}><option value="">— اختر —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="fld">الطلبية<select className="sel" name="order_id" value={ord} onChange={(e) => { setOrd(e.target.value); const x = orders.find((y) => y.id === e.target.value); if (x?.customer_id) setCust(x.customer_id); }}><option value="">— بدون طلبية</option>{list.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        <label className="fld">القطعة / الطقم<input className="inp" name="item" placeholder="مثال: كنبة 3 مقاعد من طقم الصالون" /></label>
        {w ? <div className={`full ${w.c}`}>{w.t}</div> : null}
        <label className="fld full">المشكلة<input className="inp" name="title" required placeholder="مثال: خدش في باب الخزانة بعد التركيب" /></label>
        <label className="fld full">تفاصيل المشكلة<textarea name="description" style={{ minHeight: 100 }} /></label>
        <label className="fld">نوع المشكلة<select className="sel" name="category">{Object.entries(TICKET_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="fld">الأولوية<select className="sel" name="priority">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <label className="fld">المسؤول عن المتابعة<select className="sel" name="assigned_to" defaultValue={meId}>{staff.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
      </div>
      <Submit>تقديم طلبية الدعم الفني</Submit>
    </ActionForm>
  );
}
