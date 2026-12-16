"use client";

import { useState } from "react";
import { addPayment } from "@/app/(app)/orders/actions";
import { ActionForm, Submit } from "@/components/forms";

export function PaymentForm({ orderId, customerId, remaining, todayStr, orders }: { orderId?: string; customerId?: string | null; remaining?: number; todayStr: string; orders?: { id: string; label: string }[] }) {
  const [m, setM] = useState("cash");
  return (
    <ActionForm action={addPayment} resetOnOk>
      {orderId ? <input type="hidden" name="order_id" value={orderId} /> : null}
      {customerId ? <input type="hidden" name="customer_id" value={customerId} /> : null}
      <div className="frm">
        {orders ? (
          <label className="fld">الطلبية<select className="sel" name="order_id"><option value="">دفعة على الحساب (بدون طلبية)</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
        ) : null}
        <label className="fld">المبلغ ₪<input className="inp" type="number" name="amount" min="1" step="any" required defaultValue={remaining ? Math.round(remaining) : undefined} /></label>
        <label className="fld">الطريقة<select className="sel" name="method" value={m} onChange={(e) => setM(e.target.value)}><option value="cash">نقد</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></label>
        <label className="fld">التاريخ<input className="inp" type="date" name="paid_on" defaultValue={todayStr} /></label>
        {m === "cheque" ? (<>
          <label className="fld">رقم الشيك<input className="inp" name="cheque_no" dir="ltr" /></label>
          <label className="fld">البنك<input className="inp" name="cheque_bank" /></label>
          <label className="fld">تاريخ الاستحقاق<input className="inp" type="date" name="cheque_due" /></label>
        </>) : null}
        <label className="fld full">ملاحظة<input className="inp" name="note" /></label>
      </div>
      <Submit>تسجيل الدفعة</Submit>
    </ActionForm>
  );
}
