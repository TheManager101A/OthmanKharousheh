"use client";

import { useActionState, useMemo, useState } from "react";
import { createOrder } from "@/app/(app)/orders/actions";
import { Submit, type FS } from "@/components/forms";

type Opt = { id: string; name: string };
type Cust = { id: string; name: string; phone: string | null; city: string | null; region: string };

export function NewOrderForm({ customers, suppliers, workshops, warehouses, vat, todayStr, dueDefault }: {
  customers: Cust[]; suppliers: Opt[]; workshops: Opt[]; warehouses: Opt[]; vat: { w: number; i: number }; todayStr: string; dueDefault: string;
}) {
  const [state, run] = useActionState(createOrder, {} as FS);
  const [newCust, setNewCust] = useState(customers.length === 0);
  const [custId, setCustId] = useState("");
  const [region, setRegion] = useState("w");
  const [lines, setLines] = useState([{ k: 1, qty: 1, price: 0 }]);
  const [manual, setManual] = useState("");
  const [fab, setFab] = useState("none");
  const [method, setMethod] = useState("cash");
  const total = useMemo(() => lines.reduce((a, l) => a + (l.qty || 0) * (l.price || 0), 0), [lines]);
  const price = manual !== "" ? Number(manual) : total;
  const rate = region === "i" ? vat.i : vat.w;
  const net = price / (1 + rate / 100);

  return (
    <form action={run} className="grid g21">
      <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
        <div className="card">
          <h2>1 · الزبون والتسليم</h2>
          <div className="fl">
            <button type="button" className={`pill${!newCust ? " on" : ""}`} onClick={() => setNewCust(false)}>زبون موجود</button>
            <button type="button" className={`pill${newCust ? " on" : ""}`} onClick={() => setNewCust(true)}>زبون جديد</button>
          </div>
          <div className="frm">
            {newCust ? (<>
              <label className="fld">اسم الزبون الجديد<input className="inp" name="new_customer" required /></label>
              <label className="fld">الهاتف<input className="inp" name="new_phone" dir="ltr" /></label>
              <label className="fld">المدينة<input className="inp" name="new_city" /></label>
            </>) : (
              <label className="fld full">الزبون
                <select className="sel" name="customer_id" required value={custId} onChange={(e) => { setCustId(e.target.value); const c = customers.find((x) => x.id === e.target.value); if (c) setRegion(c.region); }}>
                  <option value="">— اختر —</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}{c.city ? ` · ${c.city}` : ""}</option>)}
                </select>
              </label>
            )}
            <label className="fld">المنطقة والضريبة<select className="sel" name="region" value={region} onChange={(e) => setRegion(e.target.value)}><option value="w">الضفة الغربية — {vat.w}%</option><option value="i">الداخل — {vat.i}%</option></select></label>
            <label className="fld">تاريخ الطلبية<input className="inp" type="date" name="order_date" defaultValue={todayStr} required /></label>
            <label className="fld">موعد التسليم<input className="inp" type="date" name="due_date" defaultValue={dueDefault} /></label>
            <label className="fld">رمز الطلبية (اتركه فارغاً للترقيم التلقائي)<input className="inp" name="code" dir="ltr" placeholder="KH-0000" /></label>
            <label className="chk" style={{ alignSelf: "end", paddingBottom: 8 }}><input type="checkbox" name="urgent" /> طلبية مستعجلة</label>
          </div>
        </div>

        <div className="card">
          <div className="rowb"><h2>2 · البيان وبنود الطلبية</h2><button type="button" className="btn sm" onClick={() => setLines((l) => [...l, { k: Date.now(), qty: 1, price: 0 }])}>＋ بند</button></div>
          <div className="frm">
            <label className="fld full">البيان (عنوان مختصر يظهر في السجل)<input className="inp" name="statement" placeholder="مثال: ركنة U مخمل رمادي" /></label>
            <label className="fld full">الطلبية (التفاصيل)<textarea name="details" placeholder="الأبعاد، الخشب، القماش، اللون، ملاحظات التصنيع…" /></label>
          </div>
          {lines.map((l, i) => (
            <div key={l.k} style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10, background: "#fff" }}>
              <div className="rowb"><b>بند {i + 1}</b><span className="acts"><b className="num">{((l.qty || 0) * (l.price || 0)).toLocaleString("en-US")} ₪</b>{lines.length > 1 ? <button type="button" className="btn sm dng" onClick={() => setLines((x) => x.filter((y) => y.k !== l.k))}>✕</button> : null}</span></div>
              <div className="frm">
                <label className="fld full">الاسم<input className="inp" name="item_name" placeholder="مثال: كنبة 3 مقاعد" /></label>
                <label className="fld full">المواصفات<input className="inp" name="item_spec" placeholder="الأبعاد / الخامة / التشطيب" /></label>
                <label className="fld">الكمية<input className="inp" type="number" min="1" step="any" name="item_qty" defaultValue={1} onChange={(e) => setLines((x) => x.map((y) => (y.k === l.k ? { ...y, qty: Number(e.target.value) } : y)))} /></label>
                <label className="fld">سعر الوحدة ₪<input className="inp" type="number" min="0" step="any" name="item_price" defaultValue={0} onChange={(e) => setLines((x) => x.map((y) => (y.k === l.k ? { ...y, price: Number(e.target.value) } : y)))} /></label>
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <h2>3 · القماش والورشة</h2>
          <div className="frm">
            <label className="fld">مطلوب قماش؟<select className="sel" name="fabric_needed" value={fab} onChange={(e) => setFab(e.target.value)}>
              <option value="none">—</option><option value="yes">نعم (يُطلب من المورد)</option><option value="less">ناقص</option><option value="exist">موجود عندنا</option><option value="no">لا</option></select></label>
            <label className="fld">اسم القماش<input className="inp" name="fabric_name" /></label>
            <label className="fld">اسم المورد<select className="sel" name="fabric_supplier_id"><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            {fab === "yes" || fab === "less" ? <label className="fld">تاريخ طلب القماش<input className="inp" type="date" name="fabric_order_date" defaultValue={todayStr} /></label> : null}
            <label className="fld">الورشة (لمهدي / لأبو ناصر…)<select className="sel" name="workshop_id"><option value="">لاحقاً</option>{workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="fld">المخزن المستلم<select className="sel" name="warehouse_id"><option value="">—</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="fld full">ملاحظات<textarea name="notes" /></label>
          </div>
        </div>
      </div>

      <div className="card" style={{ position: "sticky", top: 120, background: "var(--side)" }}>
        <h2>الملخص</h2>
        <div className="rowb"><span className="sub">مجموع البنود</span><b className="num">{total.toLocaleString("en-US")} ₪</b></div>
        <label className="fld">سعر البيع النهائي ₪ (شامل الضريبة)<input className="inp" type="number" min="0" step="any" name="sale_price" value={manual !== "" ? manual : total || ""} onChange={(e) => setManual(e.target.value)} placeholder={String(total)} /></label>
        <div className="rowb"><span className="sub">الصافي قبل الضريبة</span><span className="num">{Math.round(net).toLocaleString("en-US")} ₪</span></div>
        <div className="rowb"><span className="sub">الضريبة {rate}%</span><span className="num">{Math.round(price - net).toLocaleString("en-US")} ₪</span></div>
        <hr className="sep" />
        <label className="fld">العربون ₪<input className="inp" type="number" min="0" step="any" name="deposit" defaultValue={0} /></label>
        <label className="fld">طريقة دفع العربون<select className="sel" name="deposit_method" value={method} onChange={(e) => setMethod(e.target.value)}><option value="cash">نقد</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></label>
        {state.error ? <div className="msg-er">{state.error}</div> : null}
        <Submit className="btn gold">✓ حفظ وإنشاء الطلبية</Submit>
      </div>
    </form>
  );
}
