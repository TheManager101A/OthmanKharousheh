"use client";

import { useActionState, useState } from "react";
import { createOrder, updateOrder } from "@/app/(app)/orders/actions";
import { Submit, type FS } from "@/components/forms";
import { DrawingPad } from "@/components/drawing-pad";
import { RichEditor } from "@/components/rich-editor";
import { VAL_LABEL, YN_VALUES } from "@/lib/meta";

type Opt = { id: string; name: string };
type Cust = { id: string; name: string; phone: string | null; city: string | null; address?: string | null };
export type ItemRow = { name: string; spec: string; qty?: string };
export type PriceRow = { name: string; price: string };
export type FabricRow = { fabric_name: string; supplier_id: string; qty: string; cost: string; available: "yes" | "no"; order_date: string; expected_date: string; received: boolean };
export type OrderInit = {
  id: string; code: string | null; order_date: string; statement: string | null; urgent: boolean;
  wood_ready: string; fabric_ready: string; mfg_ready: string; loaded: string; sold: string;
  load_date: string | null; sale_date: string | null; carpenter_details: string | null; cutter_details: string | null;
  carpenter_drawing?: string | null; cutter_drawing?: string | null; details?: string | null; details_he?: string | null;
  approved?: boolean; approved_by?: string | null; approved_at?: string | null; cancelled?: boolean; delivery_notes?: string | null;
  wood_cost: number; sale_price: number; due_date: string | null; notes: string | null; qty?: number; driver_fee?: number | null;
  cust_name: string | null; cust_phone: string | null;
  dealer_ref: string | null; end_name: string | null; end_phone: string | null; end_phone2: string | null; end_city: string | null; end_address: string | null; end_location: string | null;
  price_mode: string; items: ItemRow[]; prices: PriceRow[]; fabrics: FabricRow[];
};

const BG: Record<string, [string, string]> = {
  none: ["#efe6d6", "#6b5a48"], yes: ["#e3f1ea", "#2f7d5b"], no: ["#f6e3e3", "#a33a3a"], less: ["#f8ebd0", "#9a6a15"], exist: ["#e2ecf5", "#2f5f8a"],
};
function Flag({ name, label, value, onChange }: { name: string; label: string; value?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(value ?? "none");
  const [bg, fg] = BG[v] ?? BG.none;
  return (
    <label className="fld">{label}
      <select name={name} className="sel" value={v} style={{ background: bg, color: fg, fontWeight: 700 }} onChange={(e) => { setV(e.target.value); onChange?.(e.target.value); }}>
        {YN_VALUES.map((x) => <option key={x} value={x}>{VAL_LABEL[x]}</option>)}
      </select>
    </label>
  );
}
const n = (v: string | number) => Math.round(Number(v) || 0).toLocaleString("en-US");
const emptyFabric = (): FabricRow => ({ fabric_name: "", supplier_id: "", qty: "", cost: "", available: "no", order_date: "", expected_date: "", received: false });

/** Order entry: dealer (account) → end customer (delivery & support) → order with extra options → fabrics → delivery → price lines. Used for new orders and edits. */
export function NewOrderForm({ customers, suppliers, todayStr, dueDefault, nextCode, init, isGm = false }: {
  customers: Cust[]; suppliers: Opt[]; todayStr: string; dueDefault: string; nextCode: string; init?: OrderInit; isGm?: boolean;
}) {
  const edit = !!init;
  // المدير بيترجم طلبية لسا ما انوافق عليها
  const translating = edit && isGm && !init?.approved && !init?.cancelled;
  const [state, run] = useActionState(edit ? updateOrder : createOrder, {} as FS);
  const [dealer, setDealer] = useState({ name: init?.cust_name ?? "", phone: init?.cust_phone ?? "" });
  const [statement, setStatement] = useState(init?.statement ?? "");
  const [items, setItems] = useState<ItemRow[]>(init?.items ?? []);
  const [fabrics, setFabrics] = useState<FabricRow[]>(init?.fabrics?.length ? init.fabrics : []);
  const [mode, setMode] = useState<"total" | "lines">(init?.price_mode === "lines" ? "lines" : "total");
  const [total, setTotal] = useState(String(init?.sale_price ?? ""));
  const [prices, setPrices] = useState<PriceRow[]>(init?.prices?.length ? init.prices : []);
  const [loaded, setLoaded] = useState(init?.loaded ?? "none");
  const [sold, setSold] = useState(init?.sold ?? "none");
  const known = customers.find((c) => c.name === dealer.name.trim());
  const linesTotal = prices.reduce((a, p) => a + (Number(p.price) || 0), 0);
  const sale = mode === "lines" ? linesTotal : Number(total) || 0;
  const waiting = fabrics.some((f) => f.fabric_name.trim() && f.available === "no" && !f.received);

  const setItem = (i: number, p: Partial<ItemRow>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const setFab = (i: number, p: Partial<FabricRow>) => setFabrics(fabrics.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const setPrice = (i: number, p: Partial<PriceRow>) => setPrices(prices.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const toLines = () => {
    if (!prices.length) setPrices([{ name: statement || "الطلبية الأساسية", price: total }, ...items.filter((x) => x.name.trim()).map((x) => ({ name: x.name, price: "" }))]);
    setMode("lines");
  };

  return (
    <form action={run} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {edit ? <input type="hidden" name="id" value={init!.id} /> : null}
      <input type="hidden" name="items_json" value={JSON.stringify(items.filter((x) => x.name.trim()))} />
      <input type="hidden" name="fabrics_json" value={JSON.stringify(fabrics.filter((x) => x.fabric_name.trim()))} />
      <input type="hidden" name="prices_json" value={JSON.stringify(mode === "lines" ? prices.filter((x) => x.name.trim() || Number(x.price)) : [])} />
      <input type="hidden" name="price_mode" value={mode} />
      <input type="hidden" name="sale_price" value={String(sale)} />

      <div className="grid g2">
        <div className="card">
          <h2>1 · الوسيط (التاجر / صاحب المعرض)</h2>
          <span className="sub" style={{ textAlign: "start" }}>الطلبية وحسابها بينجمعوا على اسم الوسيط.</span>
          <div className="frm">
            <label className="fld">اسم الوسيط
              <input className="inp" name="customer_name" list="kh-custs" value={dealer.name} required placeholder="اكتب أو اختر من التجار"
                onChange={(e) => { const c = customers.find((x) => x.name === e.target.value); setDealer(c ? { name: c.name, phone: c.phone ?? "" } : { ...dealer, name: e.target.value }); }} />
              <datalist id="kh-custs">{customers.map((c) => <option key={c.id} value={c.name}>{c.phone ?? ""}</option>)}</datalist>
            </label>
            <label className="fld">هاتف الوسيط<input className="inp" name="phone" dir="ltr" value={dealer.phone} onChange={(e) => setDealer({ ...dealer, phone: e.target.value })} /></label>
            <label className="fld full">رقم الطلبية حسب المصدر<input className="inp" name="dealer_ref" dir="ltr" defaultValue={init?.dealer_ref ?? ""} placeholder="رقم الطلبية عند المصدر (التاجر أو المعرض)" /></label>
          </div>
          {!edit && dealer.name.trim() ? <span className="sub">{known ? "✓ وسيط موجود — الطلبية بتنضاف لحسابه" : "وسيط جديد — بيتضاف لقائمة التجار"}</span> : null}
        </div>
        <div className="card">
          <h2>2 · الزبون (للتوصيل)</h2>
          <span className="sub" style={{ textAlign: "start" }}>صاحب البيت اللي بتوصله الطلبية. هاد المربع بيوصل للشوفير.</span>
          <div className="frm">
            <label className="fld">اسم الزبون<input className="inp" name="end_name" defaultValue={init?.end_name ?? ""} /></label>
            <label className="fld">الهاتف<input className="inp" name="end_phone" dir="ltr" defaultValue={init?.end_phone ?? ""} /></label>
            <label className="fld">هاتف ثاني<input className="inp" name="end_phone2" dir="ltr" defaultValue={init?.end_phone2 ?? ""} /></label>
            <label className="fld">أجرة الشوفير ₪ (بتنقيّد مصروف عند التسليم)<input className="inp num" type="number" name="driver_fee" min="0" step="any" defaultValue={init?.driver_fee ?? ""} /></label>
            <label className="fld full">العنوان كامل — المدينة، العنوان بالتفصيل، ورابط الموقع على خرائط جوجل
              <textarea name="end_address_full" rows={3} defaultValue={[init?.end_city, init?.end_address, init?.end_location].filter(Boolean).join("\n")} placeholder={"مثال: رام الله — الطيرة، شارع المدارس، عمارة 5 ط2\nhttps://maps.google.com/…"} />
            </label>
            <label className="fld full">🚚 ملاحظات للشوفير وأمين مخزن الداخل<textarea name="delivery_notes" rows={3} defaultValue={init?.delivery_notes ?? ""} placeholder="مثال: الطابق الثالث بدون مصعد، اتصل قبل بنص ساعة" /></label>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="hd"><h2>3 · الطلبية</h2><span className="sub">رمز الطلبية: <b className="num">{edit ? init!.code : `${nextCode} (تلقائي)`}</b></span></div>
        <div className="frm">
          <label className="fld">تاريخ الطلبية<input className="inp" type="date" name="order_date" defaultValue={init?.order_date ?? todayStr} required /></label>
          <label className="fld" style={{ gridColumn: "span 2" }}>البيان الرئيسي<input className="inp" name="statement" value={statement} onChange={(e) => setStatement(e.target.value)} placeholder="مثال: طقم كنب مخمل رمادي" required /></label>
          <label className="fld">الكمية<input className="inp num" type="number" name="qty" min="0.25" step="0.25" defaultValue={init?.qty ?? 1} required /></label>
          <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" name="urgent" defaultChecked={init?.urgent} /> مستعجلة</label>
        </div>
        <div className="lines">
          {items.map((it, i) => (
            <div key={i} className="line">
              <span className="line-n">＋</span>
              <input className="inp" value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} placeholder="خيار إضافي، مثال: كرسي" />
              <input className="inp num" type="number" min="0.25" step="0.25" value={it.qty ?? "1"} onChange={(e) => setItem(i, { qty: e.target.value })} title="الكمية (ربع ونص مسموحين)" style={{ flex: "0 0 86px" }} />
              <input className="inp" value={it.spec} onChange={(e) => setItem(i, { spec: e.target.value })} placeholder="المواصفات: اللون، القياس، الآلية…" style={{ flex: 2 }} />
              <button type="button" className="btn sm dng" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="حذف">✕</button>
            </div>
          ))}
          <button type="button" className="btn sm" onClick={() => setItems([...items, { name: "", spec: "", qty: "1" }])}>＋ إضافة خيار للطلبية</button>
        </div>
        {edit ? (
          <div className="frm">
            <Flag name="wood_ready" label="جاهزة الخشب" value={init?.wood_ready} />
            <Flag name="fabric_ready" label="جاهزة القماش" value={init?.fabric_ready} />
            <Flag name="mfg_ready" label="جاهزة التصنيع" value={init?.mfg_ready} />
            <Flag name="loaded" label="تحميل الطلبية" value={init?.loaded} onChange={setLoaded} />
            <Flag name="sold" label="بيع الطلبية" value={init?.sold} onChange={setSold} />
            <label className="fld">تاريخ التحميل<input className="inp" type="date" name="load_date" defaultValue={init?.load_date ?? (loaded === "yes" ? todayStr : "")} key={"l" + loaded} /></label>
            <label className="fld">تاريخ البيع<input className="inp" type="date" name="sale_date" defaultValue={init?.sale_date ?? (sold === "yes" ? todayStr : "")} key={"s" + sold} /></label>
          </div>
        ) : null}
        <ApprovalBox init={init} />
        <div className="grid g2">
          <div className="fld" lang="he">📝 الطلبية بالعبري — الموظفة بتكتب الطلبية كاملة بالعبري هون
            <RichEditor name="details_he" initial={init?.details_he} placeholder="כל מה שהלקוח הזמין: פריטים, מידות, צבעים, חומרים, הערות…" />
          </div>
          <div className="fld">🌐 ترجمة الطلبية — المدير بيترجمها هون، وبعدين بيفصّلها للنجار والقصيص تحت
            <RichEditor name="details" initial={init?.details} placeholder="ترجمة الطلبية: القطع، القياسات، الألوان، الخامات، الملاحظات…" />
          </div>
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
        <div className="hd"><h2>4 · القماش</h2><span className="sub">كل نوع قماش مع مورده وسعره — بيطلع بكشف حساب المورد · <a href="/finance/suppliers?v=new" target="_blank" style={{ color: "var(--br)", fontWeight: 700 }}>＋ مورد جديد</a></span></div>
        {fabrics.length === 0 ? <span className="sub" style={{ textAlign: "start" }}>ما في قماش لهالطلبية. اكبس «إضافة قماش» إذا الطلبية بدها قماش.</span> : null}
        {fabrics.map((f, i) => (
          <div key={i} className="fab-row">
            <div className="frm">
              <label className="fld">نوع القماش<input className="inp" value={f.fabric_name} onChange={(e) => setFab(i, { fabric_name: e.target.value })} placeholder="مثال: مخمل رمادي 502" /></label>
              <label className="fld">المورد<select className="sel" value={f.supplier_id} onChange={(e) => setFab(i, { supplier_id: e.target.value })}><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              <label className="fld">الكمية<input className="inp" value={f.qty} onChange={(e) => setFab(i, { qty: e.target.value })} placeholder="مثال: 18 متر" /></label>
              <label className="fld">التكلفة ₪<input className="inp" type="number" min="0" step="any" value={f.cost} onChange={(e) => setFab(i, { cost: e.target.value })} /></label>
              <label className="fld">متوفر؟
                <select className="sel" value={f.available} onChange={(e) => setFab(i, { available: e.target.value as "yes" | "no" })} style={{ background: BG[f.available][0], color: BG[f.available][1], fontWeight: 700 }}>
                  <option value="yes">متوفر</option><option value="no">بدنا نطلبه</option>
                </select>
              </label>
              {f.available === "no" ? (<>
                <label className="fld">تاريخ طلبه (فارغ = لسا ما انطلب)<input className="inp" type="date" value={f.order_date} onChange={(e) => setFab(i, { order_date: e.target.value })} /></label>
                <label className="fld">متى بيوصل؟<input className="inp" type="date" value={f.expected_date} onChange={(e) => setFab(i, { expected_date: e.target.value })} /></label>
                <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" checked={f.received} onChange={(e) => setFab(i, { received: e.target.checked })} /> وصل القماش</label>
              </>) : null}
            </div>
            <button type="button" className="btn sm dng" onClick={() => setFabrics(fabrics.filter((_, j) => j !== i))}>✕ حذف هالقماش</button>
          </div>
        ))}
        <button type="button" className="btn sm" style={{ alignSelf: "start" }} onClick={() => setFabrics([...fabrics, emptyFabric()])}>＋ إضافة قماش</button>
        {waiting ? <span className="sub" style={{ color: "var(--wn)", fontWeight: 600, textAlign: "start" }}>⚠ الطلبية رح تتحول لطلبية قماش في «طلبيات القماش» لحد ما يوصل كل القماش المطلوب.</span> : null}
      </div>

      <div className="grid g2">
        {isGm ? (
          <div className="card">
            <h2>5 · التسليم والملاحظات <span className="sub">(للمدير بس)</span></h2>
            <div className="frm">
              <label className="fld full">موعد التسليم<input className="inp" type="date" name="due_date" defaultValue={init?.due_date ?? dueDefault} /></label>
              <label className="fld full">ملاحظات الطلبية (بتقدر تعدّلها بأي وقت)<textarea name="notes" rows={9} style={{ minHeight: 200 }} defaultValue={init?.notes ?? ""} /></label>
            </div>
          </div>
        ) : null}
        <div className="card">
          <h2>6 · السعر</h2>
          <div className="seg" role="radiogroup">
            <button type="button" className={`seg-b l-v${mode === "total" ? " on" : ""}`} onClick={() => setMode("total")}>سعر الطلبية كاملة</button>
            <button type="button" className={`seg-b l-e${mode === "lines" ? " on" : ""}`} onClick={toLines}>سعر لكل جزء</button>
          </div>
          {mode === "total" ? (
            <label className="fld">سعر بيع الطلبية ₪<input className="inp" type="number" min="0" step="any" value={total} onChange={(e) => setTotal(e.target.value)} required /></label>
          ) : (
            <div className="lines">
              {prices.map((p, i) => (
                <div key={i} className="line">
                  <span className="line-n num">{i + 1}</span>
                  <input className="inp" value={p.name} onChange={(e) => setPrice(i, { name: e.target.value })} placeholder={`سعر ${i + 1}`} style={{ flex: 2 }} />
                  <input className="inp num" type="number" min="0" step="any" value={p.price} onChange={(e) => setPrice(i, { price: e.target.value })} placeholder="₪" />
                  <button type="button" className="btn sm dng" onClick={() => setPrices(prices.filter((_, j) => j !== i))} aria-label="حذف">✕</button>
                </div>
              ))}
              <button type="button" className="btn sm" onClick={() => setPrices([...prices, { name: "", price: "" }])}>＋ إضافة خانة سعر</button>
            </div>
          )}
          <div className="rowb" style={{ background: "var(--side)", borderRadius: 10, padding: "8px 12px" }}><b>المجموع (Total)</b><b className="num">{n(sale)} ₪</b></div>
          {!edit ? (
            <div className="frm">
              <label className="fld">العربون ₪<input className="inp" type="number" min="0" step="any" name="deposit" defaultValue={0} /></label>
              <label className="fld">طريقة الدفع<select className="sel" name="deposit_method"><option value="cash">نقد</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></label>
            </div>
          ) : null}
        </div>
      </div>

      {edit && !translating ? <div className="card"><label className="fld">سبب التعديل (إجباري — بيتسجّل مع التاريخ واسمك وبيروح للمدير للموافقة)<textarea name="reason" required placeholder="مثال: الزبون غيّر لون القماش ل بيج" /></label></div> : null}
      {state.error ? <div className="msg-er">{state.error}</div> : null}
      {!edit ? <span className="sub" style={{ textAlign: "start" }}>بعد الحفظ، الطلبية بتروح للمدير عشان يترجمها ويكمّل طلبية النجار والقصيص ويوافق عليها.</span> : null}
      <div className="acts">
        <Submit className="btn gold">{translating ? "✓ حفظ الترجمة بدون موافقة" : edit ? "✓ حفظ التعديلات" : "✓ حفظ وإنشاء الطلبية"}</Submit>
        {translating ? <button type="submit" name="approve" value="1" className="btn pri">✓ حفظ الترجمة والموافقة على الطلبية</button> : null}
      </div>
    </form>
  );
}

/** مربع حالة موافقة المدير على الطلبية (بانتظار / وافق / رفض). */
function ApprovalBox({ init }: { init?: OrderInit }) {
  const st = !init ? "new" : init.cancelled && !init.approved ? "no" : init.approved ? "ok" : "wait";
  const look: Record<string, [string, string, string]> = {
    new: ["#efe6d6", "#6b5a48", "⏳ بعد الحفظ، الطلبية بتستنى موافقة المدير — ما بتنزل للمنجرة قبل ما يترجمها ويوافق عليها"],
    wait: ["#f8ebd0", "#9a6a15", "⏳ بانتظار موافقة المدير — المدير لسا ما ترجم الطلبية ولا وافق عليها"],
    ok: ["#e3f1ea", "#2f7d5b", `✓ وافق المدير على الطلبية${init?.approved_by ? ` — ${init.approved_by}` : ""}${init?.approved_at ? ` · ${init.approved_at.slice(0, 10)}` : ""}`],
    no: ["#f6e3e3", "#a33a3a", "✕ المدير رفض الطلبية — صارت ملغية"],
  };
  const [bg, fg, text] = look[st];
  return (
    <div role="status" style={{ background: bg, color: fg, border: `1px solid ${fg}33`, borderRadius: 12, padding: "10px 14px", fontWeight: 700 }}>
      <span className="sub" style={{ color: fg, display: "block", fontWeight: 600, textAlign: "start" }}>موافقة المدير</span>
      {text}
    </div>
  );
}
