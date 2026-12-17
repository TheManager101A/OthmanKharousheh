"use client";

import { useActionState, useState } from "react";
import { createOrder, updateOrder } from "@/app/(app)/orders/actions";
import { Submit, type FS } from "@/components/forms";
import { DrawingPad } from "@/components/drawing-pad";
import { RichEditor } from "@/components/rich-editor";
import { VAL_LABEL, YN_VALUES, FAB_VALUES } from "@/lib/meta";

type Opt = { id: string; name: string };
type Cust = { id: string; name: string; phone: string | null; city: string | null; address?: string | null };
export type OrderInit = {
  id: string; code: string | null; order_date: string; statement: string | null; urgent: boolean;
  wood_ready: string; fabric_ready: string; mfg_ready: string; fabric_received: string; loaded: string; sold: string;
  load_date: string | null; sale_date: string | null; carpenter_details: string | null; cutter_details: string | null;
  carpenter_drawing?: string | null; cutter_drawing?: string | null;
  fabric_name: string | null; fabric_supplier_id: string | null; fabric_available: string | null; fabric_order_date: string | null;
  fabric_expected_date: string | null; fabric_cost: number; wood_cost: number; sale_price: number; due_date: string | null; notes: string | null;
  cust_name: string | null; cust_phone: string | null; cust_city: string | null; cust_address: string | null;
};

const BG: Record<string, [string, string]> = {
  none: ["#efe6d6", "#6b5a48"], yes: ["#e3f1ea", "#2f7d5b"], no: ["#f6e3e3", "#a33a3a"], less: ["#f8ebd0", "#9a6a15"], exist: ["#e2ecf5", "#2f5f8a"],
};
function Flag({ name, label, kind, value, onChange }: { name: string; label: string; kind: "yn" | "fab"; value?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(value ?? "none");
  const [bg, fg] = BG[v] ?? BG.none;
  return (
    <label className="fld">{label}
      <select name={name} className="sel" value={v} style={{ background: bg, color: fg, fontWeight: 700 }} onChange={(e) => { setV(e.target.value); onChange?.(e.target.value); }}>
        {(kind === "yn" ? YN_VALUES : FAB_VALUES).map((x) => <option key={x} value={x}>{VAL_LABEL[x]}</option>)}
      </select>
    </label>
  );
}
const n = (v: string | number) => Math.round(Number(v) || 0).toLocaleString("en-US");

/** Order entry: customer → order data (with carpenter & cutter boxes) → fabric → delivery → price. Used for new orders and for edits. */
export function NewOrderForm({ customers, suppliers, todayStr, dueDefault, nextNo, init }: {
  customers: Cust[]; suppliers: Opt[]; todayStr: string; dueDefault: string; nextNo: number; init?: OrderInit;
}) {
  const edit = !!init;
  const [state, run] = useActionState(edit ? updateOrder : createOrder, {} as FS);
  const [cust, setCust] = useState({ name: init?.cust_name ?? "", phone: init?.cust_phone ?? "", city: init?.cust_city ?? "", address: init?.cust_address ?? "" });
  const [avail, setAvail] = useState(init?.fabric_available ?? "");
  const [loaded, setLoaded] = useState(init?.loaded ?? "none");
  const [sold, setSold] = useState(init?.sold ?? "none");
  const [price, setPrice] = useState(String(init?.sale_price ?? ""));
  const [wood, setWood] = useState(String(init?.wood_cost ?? ""));
  const [fabCost, setFabCost] = useState(String(init?.fabric_cost ?? ""));
  const known = customers.find((c) => c.name === cust.name.trim());
  const profit = (Number(price) || 0) - (Number(wood) || 0) - (Number(fabCost) || 0);

  return (
    <form action={run} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {edit ? <input type="hidden" name="id" value={init!.id} /> : null}

      <div className="card">
        <h2>1 · بيانات صاحب الطلبية</h2>
        <div className="frm">
          <label className="fld">اسم العميل
            <input className="inp" name="customer_name" list="kh-custs" value={cust.name} required placeholder="اكتب أو اختر من الزبائن"
              onChange={(e) => { const c = customers.find((x) => x.name === e.target.value); setCust(c ? { name: c.name, phone: c.phone ?? "", city: c.city ?? "", address: c.address ?? "" } : { ...cust, name: e.target.value }); }} />
            <datalist id="kh-custs">{customers.map((c) => <option key={c.id} value={c.name}>{c.phone ?? ""}</option>)}</datalist>
          </label>
          <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} /></label>
          <label className="fld">المدينة<input className="inp" name="city" value={cust.city} onChange={(e) => setCust({ ...cust, city: e.target.value })} /></label>
          <label className="fld">العنوان<input className="inp" name="address" value={cust.address} onChange={(e) => setCust({ ...cust, address: e.target.value })} /></label>
        </div>
        {!edit && cust.name.trim() ? <span className="sub">{known ? "✓ زبون موجود — الطلبية بتنضاف لحسابه" : "زبون جديد — بيتضاف لقائمة الزبائن"}</span> : null}
      </div>

      <div className="card">
        <div className="hd"><h2>2 · بيانات الطلبية</h2>{!edit ? <span className="sub">رقم الطلبية: <b className="num">{nextNo}</b></span> : null}</div>
        <div className="frm">
          <label className="fld">تاريخ الطلبية<input className="inp" type="date" name="order_date" defaultValue={init?.order_date ?? todayStr} required /></label>
          <label className="fld" style={{ gridColumn: "span 2" }}>البيان<input className="inp" name="statement" defaultValue={init?.statement ?? ""} placeholder="مثال: ركنة U مخمل رمادي" required /></label>
          <label className="fld">رمز الطلبية<input className="inp" name="code" dir="ltr" defaultValue={init?.code ?? ""} placeholder={edit ? "" : `KH-${String(nextNo).padStart(4, "0")} (تلقائي)`} /></label>
          <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" name="urgent" defaultChecked={init?.urgent} /> مستعجلة</label>
          <Flag name="wood_ready" label="جاهزة الخشب" kind="yn" value={init?.wood_ready} />
          <Flag name="fabric_ready" label="جاهزة القماش" kind="yn" value={init?.fabric_ready} />
          <Flag name="mfg_ready" label="جاهزة التصنيع" kind="yn" value={init?.mfg_ready} />
          <Flag name="loaded" label="تحميل الطلبية" kind="yn" value={init?.loaded} onChange={setLoaded} />
          <Flag name="sold" label="بيع الطلبية" kind="yn" value={init?.sold} onChange={setSold} />
          <label className="fld">تاريخ التحميل<input className="inp" type="date" name="load_date" defaultValue={init?.load_date ?? (loaded === "yes" ? todayStr : "")} key={"l" + loaded} /></label>
          <label className="fld">تاريخ البيع<input className="inp" type="date" name="sale_date" defaultValue={init?.sale_date ?? (sold === "yes" ? todayStr : "")} key={"s" + sold} /></label>
        </div>
        <div className="grid g2">
          <div className="fld">🪚 طلبية النجار — كل اللي بهمّ النجار بهالطلبية
            <RichEditor name="carpenter_details" initial={init?.carpenter_details} placeholder="القطع، الأبعاد، نوع الخشب، اللون، الملاحظات…" />
            <DrawingPad name="carpenter_drawing" initial={init?.carpenter_drawing} />
          </div>
          <div className="fld">✂️ طلبية القصيص — كل اللي بهمّ القصيص بهالطلبية
            <RichEditor name="cutter_details" initial={init?.cutter_details} placeholder="القماش، القياسات، عدد القطع، الملاحظات…" />
            <DrawingPad name="cutter_drawing" initial={init?.cutter_drawing} />
          </div>
        </div>
        <span className="sub">بعد الحفظ، كل وحدة فيهم بتنتقل لسلة الطباعة الخاصة فيها (طلبيات النجار / طلبيات القصيص).</span>
      </div>

      <div className="card">
        <h2>3 · القماش</h2>
        <div className="frm">
          <label className="fld">نوع القماش<input className="inp" name="fabric_name" defaultValue={init?.fabric_name ?? ""} placeholder="مثال: مخمل رمادي 502" /></label>
          <label className="fld">مورد القماش<select className="sel" name="fabric_supplier_id" defaultValue={init?.fabric_supplier_id ?? ""}><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="fld">هل القماش متوفر؟
            <select className="sel" name="fabric_available" value={avail} onChange={(e) => setAvail(e.target.value)} style={avail ? { background: BG[avail][0], color: BG[avail][1], fontWeight: 700 } : undefined}>
              <option value="">—</option><option value="yes">نعم، متوفر</option><option value="no">لا، بدنا نطلبه</option>
            </select>
          </label>
          {avail === "no" ? (<>
            <label className="fld">تاريخ طلبه من المورد (فارغ = لسا ما انطلب)<input className="inp" type="date" name="fabric_order_date" defaultValue={init?.fabric_order_date ?? ""} /></label>
            <label className="fld">متى رح يوصل؟<input className="inp" type="date" name="fabric_expected_date" defaultValue={init?.fabric_expected_date ?? ""} /></label>
            <Flag name="fabric_received" label="استلام القماش" kind="fab" value={init?.fabric_received ?? "no"} />
          </>) : null}
          {avail === "no" ? <span className="full sub" style={{ color: "var(--wn)", fontWeight: 600 }}>⚠ الطلبية رح تتحول لطلبية قماش في «طلبيات القماش» لحد ما يوصل القماش.</span> : null}
          <label className="fld">تكلفة القماش ₪<input className="inp" type="number" min="0" step="any" name="fabric_cost" value={fabCost} onChange={(e) => setFabCost(e.target.value)} /></label>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>4 · التسليم</h2>
          <div className="frm">
            <label className="fld">موعد التسليم<input className="inp" type="date" name="due_date" defaultValue={init?.due_date ?? dueDefault} /></label>
            <label className="fld full">ملاحظات<textarea name="notes" defaultValue={init?.notes ?? ""} /></label>
          </div>
        </div>
        <div className="card">
          <h2>5 · تفاصيل السعر</h2>
          <div className="frm">
            <label className="fld">سعر بيع الطلبية ₪<input className="inp" type="number" min="0" step="any" name="sale_price" value={price} onChange={(e) => setPrice(e.target.value)} required /></label>
            <label className="fld">تكلفة الخشب المتوقعة ₪<input className="inp" type="number" min="0" step="any" name="wood_cost" value={wood} onChange={(e) => setWood(e.target.value)} /></label>
          </div>
          <div className="rowb"><span className="sub">تكلفة القماش (من خانة القماش)</span><span className="num">{n(fabCost)} ₪</span></div>
          <div className="rowb" style={{ background: "var(--side)", borderRadius: 10, padding: "8px 12px" }}><b>الربح المتوقع</b><b className="num" style={{ color: profit < 0 ? "var(--er)" : "var(--ok)" }}>{n(profit)} ₪</b></div>
          {!edit ? (
            <div className="frm">
              <label className="fld">العربون ₪<input className="inp" type="number" min="0" step="any" name="deposit" defaultValue={0} /></label>
              <label className="fld">طريقة الدفع<select className="sel" name="deposit_method"><option value="cash">نقد</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></label>
            </div>
          ) : null}
        </div>
      </div>

      {edit ? <div className="card"><label className="fld">سبب التعديل (بيتسجّل بسجل الطلبية)<input className="inp" name="reason" placeholder="مثال: الزبون غيّر لون القماش" /></label></div> : null}
      {state.error ? <div className="msg-er">{state.error}</div> : null}
      <div className="acts"><Submit className="btn gold">{edit ? "✓ حفظ التعديلات" : "✓ حفظ وإنشاء الطلبية"}</Submit></div>
    </form>
  );
}
