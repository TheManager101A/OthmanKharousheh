"use client";

import { useState } from "react";
import { addCheques } from "@/app/(app)/customers/actions";
import { ActionForm, Submit } from "@/components/forms";

/** Enter several cheques at once (number, bank, due date, amount). */
export function ChequesForm({ customerId, orders }: { customerId: string; orders: { id: string; label: string }[] }) {
  const [rows, setRows] = useState([1, 2]);
  return (
    <ActionForm action={addCheques} resetOnOk>
      <input type="hidden" name="customer_id" value={customerId} />
      <label className="fld">عن طلبية<select className="sel" name="order_id"><option value="">على الحساب العام</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <div className="tw"><table>
        <thead><tr><th>رقم الشيك</th><th>البنك</th><th>تاريخ الاستحقاق</th><th>المبلغ ₪</th><th></th></tr></thead>
        <tbody>{rows.map((k) => (
          <tr key={k}>
            <td><input className="inp" name="no" dir="ltr" style={{ width: "100%" }} /></td>
            <td><input className="inp" name="bank" style={{ width: "100%" }} /></td>
            <td><input className="inp" type="date" name="due" style={{ width: "100%" }} /></td>
            <td><input className="inp" type="number" min="0" step="any" name="amount" style={{ width: "100%" }} /></td>
            <td>{rows.length > 1 ? <button type="button" className="btn sm dng" onClick={() => setRows(rows.filter((x) => x !== k))}>✕</button> : null}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <div className="acts"><button type="button" className="btn sm" onClick={() => setRows([...rows, Date.now()])}>＋ شيك آخر</button><Submit>حفظ الشيكات</Submit></div>
    </ActionForm>
  );
}
