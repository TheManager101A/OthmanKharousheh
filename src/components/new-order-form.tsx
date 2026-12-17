"use client";

import { useActionState, useMemo, useState } from "react";
import { createOrder } from "@/app/(app)/orders/actions";
import { Submit, type FS } from "@/components/forms";
import { DEPTS, FAB_VALUES, PRIORITY, TYPES, VAL_LABEL, YN_VALUES } from "@/lib/meta";

type Opt = { id: string; name: string };
type Cust = { id: string; name: string; phone: string | null; city: string | null; region: string };

const BG: Record<string, [string, string]> = {
  none: ["#efe6d6", "#6b5a48"], yes: ["#e3f1ea", "#2f7d5b"], no: ["#f6e3e3", "#a33a3a"], less: ["#f8ebd0", "#9a6a15"], exist: ["#e2ecf5", "#2f5f8a"],
};
function Flag({ name, label, kind, value, onChange }: { name: string; label: string; kind: "yn" | "fab"; value?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(value ?? "none");
  const [bg, fg] = BG[v];
  return (
    <label className="fld">{label}
      <select name={name} className="sel" value={v} style={{ background: bg, color: fg, fontWeight: 700 }} onChange={(e) => { setV(e.target.value); onChange?.(e.target.value); }}>
        {(kind === "yn" ? YN_VALUES : FAB_VALUES).map((x) => <option key={x} value={x}>{VAL_LABEL[x]}</option>)}
      </select>
    </label>
  );
}

export function NewOrderForm({ customers, suppliers, workshops, warehouses, vat, todayStr, dueDefault, nextNo }: {
  customers: Cust[]; suppliers: Opt[]; workshops: Opt[]; warehouses: Opt[]; vat: { w: number; i: number }; todayStr: string; dueDefault: string; nextNo: number;
}) {
  const [state, run] = useActionState(createOrder, {} as FS);
  const [cust, setCust] = useState("");
  const [region, setRegion] = useState("w");
  const [lines, setLines] = useState<{ k: number; qty: number; price: number }[]>([]);
  const [manual, setManual] = useState("");
  const [fab, setFab] = useState("none");
  const [loaded, setLoaded] = useState("none");
  const [sold, setSold] = useState("none");
  const [depts, setDepts] = useState<string[]>(["carp", "uph", "fin", "qc"]);
  const total = useMemo(() => lines.reduce((a, l) => a + (l.qty || 0) * (l.price || 0), 0), [lines]);
  const price = manual !== "" ? Number(manual) : total;
  const rate = region === "i" ? vat.i : vat.w;
  const net = price / (1 + rate / 100);
  const known = customers.find((c) => c.name === cust.trim());

  return (
    <form action={run} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card">
        <div className="hd"><h2>1 · بيانات الطلبية — نفس أعمدة ملف الإكسل بالترتيب</h2><span className="sub">رقم الطلبية التالي: <b className="num">{nextNo}</b></span></div>
        <div className="frm">
          <label className="fld">تاريخ الطلبية<input className="inp" type="date" name="order_date" defaultValue={todayStr} required /></label>
          <label className="fld" style={{ gridColumn: "span 2" }}>البيان<input className="inp" name="statement" placeholder="مثال: ركنة U مخمل رمادي" required /></label>
          <Flag name="wood_ready" label="جاهزة الخشب" kind="yn" />
          <Flag name="fabric_ready" label="جاهزة القماش" kind="yn" />
          <Flag name="mfg_ready" label="جاهزة التصنيع" kind="yn" />
          <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" name="urgent" /> مستعجلة</label>
          <label className="fld full">الطلبية<textarea name="details" placeholder="تفاصيل الطلبية: القطع، الأبعاد، الخشب، اللون…" /></label>
          <label className="fld">رمز الطلبية<input className="inp" name="code" dir="ltr" placeholder={`KH-${String(nextNo).padStart(4, "0")} (تلقائي إن تُرك فارغاً)`} /></label>
          <Flag name="fabric_needed" label="مطلوب قماش" kind="fab" onChange={setFab} />
          <label className="fld">اسم القماش<input className="inp" name="fabric_name" /></label>
          <label className="fld">اسم المورد<select className="sel" name="fabric_supplier_id"><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="fld">تاريخ طلب القماش<input className="inp" type="date" name="fabric_order_date" defaultValue={fab === "yes" || fab === "less" ? todayStr : ""} key={fab} /></label>
          <Flag name="fabric_received" label="استلام القماش" kind="fab" />
          <Flag name="for_mahdi" label="طلبية لمهدي" kind="fab" />
          <Flag name="for_abu_nasser" label="طلبية لأبو ناصر" kind="fab" />
          <Flag name="fabric_got" label="استلم قماشها؟" kind="fab" />
          <Flag name="fabric_returned" label="قماش مرتجع" kind="fab" />
          <Flag name="loaded" label="تحميل الطلبية" kind="yn" onChange={setLoaded} />
          <Flag name="sold" label="بيع الطلبية" kind="yn" onChange={setSold} />
          <label className="fld">سعر البيع ₪<input className="inp" type="number" min="0" step="any" name="sale_price" value={manual !== "" ? manual : total || ""} onChange={(e) => setManual(e.target.value)} placeholder="0" /></label>
          <label className="fld">تاريخ التحميل<input className="inp" type="date" name="load_date" defaultValue={loaded === "yes" ? todayStr : ""} key={"l" + loaded} /></label>
          <label className="fld">تاريخ البيع<input className="inp" type="date" name="sale_date" defaultValue={sold === "yes" ? todayStr : ""} key={"s" + sold} /></label>
          <label className="fld">اسم العميل
            <input className="inp" name="customer_name" list="kh-custs" value={cust} onChange={(e) => { setCust(e.target.value); const c = customers.find((x) => x.name === e.target.value); if (c) setRegion(c.region); }} placeholder="اكتب أو اختر" required />
            <datalist id="kh-custs">{customers.map((c) => <option key={c.id} value={c.name}>{c.phone ?? ""}</option>)}</datalist>
          </label>
        </div>
        {cust.trim() && !known ? (
          <div className="frm" style={{ background: "var(--side)", borderRadius: 12, padding: 12 }}>
            <span className="sub full">زبون جديد — بيتضاف لقائمة الزبائن:</span>
            <label className="fld">الهاتف<input className="inp" name="new_phone" dir="ltr" /></label>
            <label className="fld">المدينة<input className="inp" name="new_city" /></label>
          </div>
        ) : null}
      </div>

      <div className="grid g21">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div className="card">
            <h2>2 · التصنيف والتسليم</h2>
            <div className="frm">
              <label className="fld">نوع الطلبية<select className="sel" name="type" defaultValue="cust">{TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
              <label className="fld">الأولوية<select className="sel" name="priority" defaultValue="n">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
              <label className="fld">المنطقة والضريبة<select className="sel" name="region" value={region} onChange={(e) => setRegion(e.target.value)}><option value="w">الضفة الغربية — {vat.w}%</option><option value="i">الداخل — {vat.i}%</option></select></label>
              <label className="fld">موعد التسليم<input className="inp" type="date" name="due_date" defaultValue={dueDefault} /></label>
              <label className="fld">الورشة<select className="sel" name="workshop_id"><option value="">—</option>{workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
              <label className="fld">المخزن المستلم<select className="sel" name="warehouse_id"><option value="">—</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            </div>
          </div>
          <div className="card">
            <h2>3 · الأقسام المشاركة في التصنيع</h2>
            <div className="frm">{DEPTS.map((d) => (
              <label key={d.key} className="chk"><input type="checkbox" name="dept" value={d.key} checked={depts.includes(d.key)} onChange={() => setDepts(depts.includes(d.key) ? depts.filter((x) => x !== d.key) : [...depts, d.key])} /> {d.label} <span className="sub">({d.weight}%)</span></label>
            ))}</div>
          </div>
          <div className="card">
            <div className="rowb"><h2>4 · بنود الطلبية (اختياري — مواصفات وسعر لكل قطعة)</h2><button type="button" className="btn sm" onClick={() => setLines((l) => [...l, { k: Date.now(), qty: 1, price: 0 }])}>＋ بند</button></div>
            {lines.length === 0 ? <span className="sub">بدون بنود: السعر بيتسجّل كإجمالي من «سعر البيع».</span> : null}
            {lines.map((l, i) => (
              <div key={l.k} style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10, background: "#fff" }}>
                <div className="rowb"><b>بند {i + 1}</b><span className="acts"><b className="num">{((l.qty || 0) * (l.price || 0)).toLocaleString("en-US")} ₪</b><button type="button" className="btn sm dng" onClick={() => setLines((x) => x.filter((y) => y.k !== l.k))}>✕</button></span></div>
                <div className="frm">
                  <label className="fld full">الاسم والوصف<input className="inp" name="item_name" placeholder="مثال: كنبة 3 مقاعد" /></label>
                  <label className="fld full">الأبعاد والخامة والتشطيب<input className="inp" name="item_spec" /></label>
                  <label className="fld">الكمية<input className="inp" type="number" min="1" step="any" name="item_qty" defaultValue={1} onChange={(e) => setLines((x) => x.map((y) => (y.k === l.k ? { ...y, qty: Number(e.target.value) } : y)))} /></label>
                  <label className="fld">السعر الإفرادي ₪<input className="inp" type="number" min="0" step="any" name="item_price" defaultValue={0} onChange={(e) => setLines((x) => x.map((y) => (y.k === l.k ? { ...y, price: Number(e.target.value) } : y)))} /></label>
                </div>
              </div>
            ))}
            <label className="fld">ملاحظات<textarea name="notes" /></label>
          </div>
        </div>
        <div className="card" style={{ position: "sticky", top: 120, background: "var(--side)" }}>
          <h2>الملخص</h2>
          {lines.length ? <div className="rowb"><span className="sub">مجموع البنود</span><b className="num">{total.toLocaleString("en-US")} ₪</b></div> : null}
          <div className="rowb"><span className="sub">الصافي قبل الضريبة</span><span className="num">{Math.round(net).toLocaleString("en-US")} ₪</span></div>
          <div className="rowb"><span className="sub">الضريبة {rate}%</span><span className="num">{Math.round(price - net).toLocaleString("en-US")} ₪</span></div>
          <div className="rowb"><b>الإجمالي</b><b className="num" style={{ fontSize: 22 }}>{Math.round(price).toLocaleString("en-US")} ₪</b></div>
          <hr className="sep" />
          <label className="fld">العربون ₪<input className="inp" type="number" min="0" step="any" name="deposit" defaultValue={0} /></label>
          <label className="fld">طريقة الدفع<select className="sel" name="deposit_method"><option value="cash">نقد</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></label>
          {state.error ? <div className="msg-er">{state.error}</div> : null}
          <Submit className="btn gold">✓ حفظ وإنشاء الطلبية</Submit>
        </div>
      </div>
    </form>
  );
}
