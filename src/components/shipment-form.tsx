"use client";

import { useState } from "react";
import { createShipment } from "@/app/(app)/delivery/actions";
import { ActionForm, Submit } from "@/components/forms";

type O = { id: string; code: string | null; statement: string | null; cust_name: string | null; city: string | null; due: string | null; appt: string | null; where: string };

/** Build a shipment (منجرة → مخزن الداخل، أو مخزن الداخل → الزبائن): driver name + phone and one cost for the whole trip — a company expense, no مقاصة. */
export function ShipmentForm({ kind, orders }: { kind: "transfer" | "delivery"; orders: O[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const [inside, setInside] = useState(true);
  const [drivers, setDrivers] = useState(kind === "transfer" ? [{ name: "", phone: "", cost: "" }, { name: "", phone: "", cost: "" }] : [{ name: "", phone: "", cost: "" }]);
  const setD = (i: number, p: Partial<{ name: string; phone: string; cost: string }>) => setDrivers(drivers.map((d, j) => (j === i ? { ...d, ...p } : d)));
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
            <label className="fld full">ملاحظات<input className="inp" name="note" placeholder="أي ملاحظة على النقلة" /></label>
          </div>
        </>
      ) : (
        <div className="frm">
          <label className="fld full">ملاحظات<input className="inp" name="note" /></label>
        </div>
      )}
      <input type="hidden" name="drivers" value={JSON.stringify(drivers)} />
      <div className="tw"><table className="lines-t">
        <thead><tr><th>السائق</th>{kind === "delivery" ? <th>رقمه</th> : null}<th>تكلفة النقل ₪</th><th></th></tr></thead>
        <tbody>{drivers.map((d, i) => (
          <tr key={i}>
            <td><input className="inp" value={d.name} onChange={(e) => setD(i, { name: e.target.value })} required={i === 0} placeholder={`اسم السائق ${i + 1}`} /></td>
            {kind === "delivery" ? <td><input className="inp num" type="tel" dir="ltr" value={d.phone} onChange={(e) => setD(i, { phone: e.target.value })} /></td> : null}
            <td><input className="inp num" type="number" min="0" step="any" value={d.cost} onChange={(e) => setD(i, { cost: e.target.value })} placeholder="0" style={{ width: 130 }} /></td>
            <td>{drivers.length > 1 ? <button type="button" className="btn sm dng" onClick={() => setDrivers(drivers.filter((_, j) => j !== i))}>✕</button> : null}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={kind === "delivery" ? 2 : 1}><button type="button" className="btn sm" onClick={() => setDrivers([...drivers, { name: "", phone: "", cost: "" }])}>＋ سائق</button><span style={{ marginInlineStart: 12 }}>مجموع تكلفة النقل</span></td><td className="num">{drivers.reduce((a, d) => a + (Number(d.cost) || 0), 0).toLocaleString("en-US")} ₪</td><td></td></tr></tfoot>
      </table></div>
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
