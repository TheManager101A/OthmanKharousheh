"use client";

import { useState } from "react";
import { createShipment } from "@/app/(app)/delivery/actions";
import { ActionForm, Submit } from "@/components/forms";

type O = { id: string; code: string | null; statement: string | null; cust_name: string | null; city: string | null; due: string | null; appt: string | null; where: string };

/** Build a shipment: pick orders, a transport price for each (مقاصة), and the transport owner's details. */
export function ShipmentForm({ kind, orders }: { kind: "transfer" | "delivery"; orders: O[] }) {
  const [sel, setSel] = useState<string[]>([]);
  if (!orders.length) return <div className="empty">{kind === "transfer" ? "لا طلبيات جاهزة بمخزن الشركة أو المنجرة" : "لا طلبيات بمخزن الداخل"}</div>;
  return (
    <ActionForm action={createShipment} resetOnOk>
      <input type="hidden" name="kind" value={kind} />
      <div className="frm">
        <label className="fld">اسم صاحب سيارة النقل<input className="inp" name="driver_name" required /></label>
        <label className="fld">رقم هاتفه<input className="inp" name="driver_phone" dir="ltr" /></label>
        <label className="fld">السيارة / رقم اللوحة<input className="inp" name="vehicle" /></label>
        <label className="fld">موعد الطلوع<input className="inp" type="datetime-local" name="depart_at" /></label>
        <label className="fld full">ملاحظة<input className="inp" name="note" /></label>
      </div>
      <div className="tw"><table>
        <thead><tr><th></th><th>الطلبية</th><th>العميل</th><th>{kind === "transfer" ? "مكانها الحالي" : "المدينة"}</th><th>{kind === "transfer" ? "موعد التسليم" : "موعد التسليم المتفق"}</th><th>سعر النقلة ₪ (مقاصة)</th></tr></thead>
        <tbody>{orders.map((o) => {
          const on = sel.includes(o.id);
          return (
            <tr key={o.id} style={on ? { background: "#fbf3e2" } : undefined}>
              <td><input type="checkbox" name="order" value={o.id} checked={on} onChange={() => setSel(on ? sel.filter((x) => x !== o.id) : [...sel, o.id])} /></td>
              <td><b className="num">{o.code}</b><div className="sub">{o.statement}</div></td>
              <td>{o.cust_name}</td>
              <td>{kind === "transfer" ? o.where : o.city ?? "—"}</td>
              <td className="num">{(kind === "delivery" ? o.appt ?? o.due : o.due) ?? "—"}</td>
              <td><input className="inp" type="number" min="0" step="any" name={`price_${o.id}`} disabled={!on} placeholder="0" style={{ width: 110 }} /></td>
            </tr>
          );
        })}</tbody>
      </table></div>
      <div className="acts"><span className="sub">محدّد: <b>{sel.length}</b></span><Submit>إنشاء النقلة</Submit></div>
    </ActionForm>
  );
}
