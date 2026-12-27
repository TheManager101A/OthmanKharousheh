"use client";

import { useState } from "react";
import { createShipment } from "@/app/(app)/delivery/actions";
import { ActionForm, Submit } from "@/components/forms";

type O = { id: string; code: string | null; statement: string | null; cust_name: string | null; city: string | null; due: string | null; appt: string | null; where: string };

/** Build a shipment (منجرة → مخزن الداخل، أو مخزن الداخل → الزبائن): driver name + phone and one cost for the whole trip — a company expense, no مقاصة. */
export function ShipmentForm({ kind, orders }: { kind: "transfer" | "delivery"; orders: O[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const [inside, setInside] = useState(true);
  if (!orders.length) return <div className="empty">{kind === "transfer" ? "لا طلبيات جاهزة بالمنجرة" : "لا طلبيات بمخزن الداخل"}</div>;
  return (
    <ActionForm action={createShipment} resetOnOk>
      <input type="hidden" name="kind" value={kind} />
      {kind === "transfer" ? (
        <>
          <div className="seg" role="radiogroup" style={{ alignSelf: "start" }}>
            <button type="button" className={`seg-b${inside ? " on" : ""}`} onClick={() => setInside(true)}>🏬 لمخزن الداخل</button>
            <button type="button" className={`seg-b l-e${!inside ? " on" : ""}`} onClick={() => setInside(false)}>🏠 مباشرة للزبون (مش للداخل)</button>
          </div>
          <input type="hidden" name="to_inside" value={inside ? "1" : "0"} />
          {!inside ? <span className="sub" style={{ textAlign: "start" }}>الطلبيات ما بتنبعت لمخزن الداخل: أول ما تكبس «طلعت» بتتسلّم للزبون وبتنزل بالمبيعات مباشرة (وبتبلّش الكفالة).</span> : null}
          <div className="frm">
            <label className="fld">اسم السائق الأول<input className="inp" name="driver_name" required /></label>
            <label className="fld">اسم السائق الثاني<input className="inp" name="driver2_name" placeholder="إذا في سائق ثاني" /></label>
            <label className="fld">{inside ? "تكلفة النقل من المنجرة لمخزن الداخل ₪" : "تكلفة النقل من المنجرة للزبون ₪"}<input className="inp num" type="number" name="total_cost" min="0" step="any" required placeholder="سعر النقلة كاملة" /></label>
            <label className="fld full">ملاحظات<input className="inp" name="note" placeholder="أي ملاحظة على النقلة" /></label>
          </div>
        </>
      ) : (
        <div className="frm">
          <label className="fld">اسم السائق<input className="inp" name="driver_name" required /></label>
          <label className="fld">رقم السائق<input className="inp" name="driver_phone" type="tel" dir="ltr" /></label>
          <label className="fld">تكلفة التوصيل ₪ (للعلم — مش من مصاريف الشركة)<input className="inp num" type="number" name="total_cost" min="0" step="any" placeholder="0" /></label>
          <label className="fld full">ملاحظات<input className="inp" name="note" /></label>
        </div>
      )}
      <div className="tw"><table>
        <thead><tr><th></th><th>الطلبية</th><th>العميل</th><th>{kind === "transfer" ? "مكانها الحالي" : "المدينة"}</th><th>{kind === "transfer" ? "موعد التسليم" : "موعد التسليم المتفق"}</th></tr></thead>
        <tbody>{orders.map((o) => {
          const on = sel.includes(o.id);
          return (
            <tr key={o.id} style={on ? { background: "#fbf3e2" } : undefined}>
              <td><input type="checkbox" name="order" value={o.id} checked={on} onChange={() => setSel(on ? sel.filter((x) => x !== o.id) : [...sel, o.id])} /></td>
              <td><b className="num">{o.code}</b><div className="sub">{o.statement}</div></td>
              <td>{o.cust_name}</td>
              <td>{kind === "transfer" ? o.where : o.city ?? "—"}</td>
              <td className="num">{(kind === "delivery" ? o.appt ?? o.due : o.due) ?? "—"}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      <div className="acts"><span className="sub">محدّد: <b>{sel.length}</b></span><Submit>إنشاء النقلة</Submit></div>
    </ActionForm>
  );
}
