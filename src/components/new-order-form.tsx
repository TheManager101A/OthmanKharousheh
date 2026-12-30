"use client";

import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { checkDealerRef, createOrder, updateOrder } from "@/app/(app)/orders/actions";
import { PendingProvider, Submit, type FS } from "@/components/forms";
import { DrawingPad } from "@/components/drawing-pad";
import { RichEditor } from "@/components/rich-editor";
import { VAL_LABEL, YN_VALUES } from "@/lib/meta";

type Opt = { id: string; name: string };
type Cust = { id: string; name: string; phone: string | null; city: string | null; address?: string | null };
export type ItemRow = { name: string; spec: string; qty?: string };
export type PriceRow = { name: string; price: string; src?: string };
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

type Props = { customers: Cust[]; suppliers: Opt[]; todayStr: string; dueDefault: string; nextCode: string; init?: OrderInit; isGm?: boolean };

type Draft = { at: number; f: Record<string, string> };
const DRAFT_FIELDS = ["customer_name", "phone", "dealer_ref", "end_name", "end_phone", "end_phone2", "driver_fee", "end_address_full", "delivery_notes", "order_date", "statement", "qty", "urgent",
  "details_he", "details", "carpenter_details", "cutter_details", "carpenter_drawing", "cutter_drawing", "due_date", "notes", "items_json", "fabrics_json", "prices_json", "price_mode", "sale_price",
  "wood_ready", "fabric_ready", "mfg_ready", "loaded", "sold", "load_date", "sale_date", "reason", "deposit", "deposit_method"];
const pj = <T,>(v: string | undefined, def: T): T => { try { return v ? (JSON.parse(v) as T) : def; } catch { return def; } };
/** يحوّل المسودة المحفوظة لقيم أولية للنموذج. */
function draftToSeed(f: Record<string, string>, base?: OrderInit): Partial<OrderInit> {
  const items = pj<ItemRow[]>(f.items_json, []).map((x) => ({ name: x.name, spec: x.spec ?? "", qty: String(x.qty ?? "1") }));
  return {
    ...(base ?? {}),
    cust_name: f.customer_name ?? "", cust_phone: f.phone ?? "", dealer_ref: f.dealer_ref ?? "", end_name: f.end_name ?? "", end_phone: f.end_phone ?? "", end_phone2: f.end_phone2 ?? "",
    driver_fee: f.driver_fee ? Number(f.driver_fee) : null, end_city: null, end_address: f.end_address_full ?? "", end_location: null, delivery_notes: f.delivery_notes ?? "",
    order_date: f.order_date || base?.order_date || "", statement: f.statement ?? "", qty: Number(f.qty) || 1, urgent: f.urgent === "on",
    details_he: f.details_he ?? "", details: f.details ?? "", carpenter_details: f.carpenter_details ?? "", cutter_details: f.cutter_details ?? "",
    carpenter_drawing: f.carpenter_drawing || null, cutter_drawing: f.cutter_drawing || null,
    due_date: f.due_date || base?.due_date || null, notes: f.notes ?? base?.notes ?? "",
    items, fabrics: pj<FabricRow[]>(f.fabrics_json, []), prices: pj<PriceRow[]>(f.prices_json, []).map((x) => ({ name: x.name, price: String(x.price ?? ""), ...(x.src ? { src: x.src } : {}) })),
    price_mode: f.price_mode || "total", sale_price: Number(f.sale_price) || 0,
    ...(f.wood_ready ? { wood_ready: f.wood_ready, fabric_ready: f.fabric_ready, mfg_ready: f.mfg_ready, loaded: f.loaded, sold: f.sold, load_date: f.load_date || null, sale_date: f.sale_date || null } : {}),
  };
}
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "هلأ" : m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(t));
};

/**
 * النموذج مع حفظ تلقائي: كل اللي بينكتب (التفاصيل والرسومات والأقمشة والأسعار) بينحفظ على الجهاز كل ثانيتين.
 * إذا انسكّرت الصفحة أو صار إشي، لما ترجع بتلاقي كل إشي زي ما تركته. المسودة بتنمسح لما تنحفظ الطلبية.
 */
export function NewOrderForm(props: Props) {
  const key = props.init ? `kh_order_draft_${props.init.id}` : "kh_order_draft_new";
  const formRef = useRef<HTMLFormElement>(null);
  const last = useRef("");
  const sent = useRef(false);
  const [ver, setVer] = useState(0);
  const [seed, setSeed] = useState<Partial<OrderInit> | undefined>(undefined);
  const [banner, setBanner] = useState<{ kind: "restored" | "ask"; at: number; f?: Record<string, string> } | null>(null);
  const [warn, setWarn] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const dr = JSON.parse(raw) as Draft;
      if (!dr?.f || Date.now() - dr.at > 30 * 86400000) { localStorage.removeItem(key); return; }
      last.current = JSON.stringify(dr.f);
      if (props.init) setBanner({ kind: "ask", at: dr.at, f: dr.f });
      else { setSeed(draftToSeed(dr.f)); setVer((v) => v + 1); setBanner({ kind: "restored", at: dr.at }); }
    } catch { /* المتصفح ما بيسمح بالتخزين */ }
  }, [key, props.init]);

  const save = useCallback(() => {
    const f = formRef.current;
    if (!f || sent.current) return;
    const fd = new FormData(f);
    const o: Record<string, string> = {};
    for (const k of DRAFT_FIELDS) { const v = fd.get(k); if (typeof v === "string" && v !== "") o[k] = v; }
    const js = JSON.stringify(o);
    if (js === last.current) return;
    last.current = js;
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), f: o } satisfies Draft)); setWarn(""); }
    catch {
      // المساحة ما كفّت (رسومات كبيرة): بنحفظ بدون الرسومات
      try { const { carpenter_drawing: _a, cutter_drawing: _b, ...rest } = o; localStorage.setItem(key, JSON.stringify({ at: Date.now(), f: rest })); setWarn("انحفظت المسودة بدون الرسومات لأنها كبيرة على ذاكرة الجهاز"); } catch { setWarn("ما قدرت أحفظ مسودة على هالجهاز"); }
    }
  }, [key]);

  useEffect(() => {
    const t = setInterval(save, 2000);
    const h = () => save();
    window.addEventListener("beforeunload", h);
    document.addEventListener("visibilitychange", h);
    return () => { clearInterval(t); window.removeEventListener("beforeunload", h); document.removeEventListener("visibilitychange", h); };
  }, [save]);

  const discard = () => { try { localStorage.removeItem(key); } catch { /* */ } last.current = ""; setSeed(undefined); setVer((v) => v + 1); setBanner(null); };
  const restore = () => { if (banner?.f) { setSeed(draftToSeed(banner.f, props.init)); setVer((v) => v + 1); setBanner({ kind: "restored", at: banner.at }); } };
  // بعد الإرسال: المسودة بتضل لحد ما تنحفظ الطلبية وتنتقل الصفحة؛ إذا رجع خطأ بيرجع الحفظ التلقائي
  const submitted = () => { save(); sent.current = true; };
  const failed = useCallback(() => { sent.current = false; }, []);
  // انحفظت الطلبية والصفحة انتقلت: المسودة بتنمسح
  useEffect(() => () => { if (sent.current) { try { localStorage.removeItem(key); } catch { /* */ } } }, [key]);

  return (
    <>
      {banner ? (
        <div className="draft-bar" role="status">
          {banner.kind === "restored"
            ? <><span>📝 رجّعتلك اللي كنت كاتبه ({ago(banner.at)}) — الرسومات والتفاصيل زي ما تركتها.</span><button type="button" className="btn sm" onClick={discard}>بدء من جديد</button></>
            : <><span>📝 في تعديلات ما انحفظت على هالطلبية ({ago(banner.at)}).</span><button type="button" className="btn sm gold" onClick={restore}>استرجاعها</button><button type="button" className="btn sm" onClick={discard}>تجاهلها</button></>}
        </div>
      ) : null}
      {warn ? <div className="msg-er">{warn}</div> : null}
      <OrderFormInner key={ver} {...props} seed={seed} formRef={formRef} onSubmitted={submitted} onFailed={failed} />
    </>
  );
}

/** Order entry: dealer (account) → end customer (delivery & support) → order with extra options → fabrics → delivery → price lines. Used for new orders and edits. */
function OrderFormInner({ customers, suppliers, todayStr, dueDefault, nextCode, init, seed, isGm = false, formRef, onSubmitted, onFailed }: Props & { seed?: Partial<OrderInit>; formRef: React.RefObject<HTMLFormElement | null>; onSubmitted: () => void; onFailed: () => void }) {
  const edit = !!init;
  const d = (seed ?? init) as OrderInit | undefined;
  // تنبيه إذا رقم طلبية الزبون مسجّل لطلبية ثانية
  const [dupes, setDupes] = useState<Awaited<ReturnType<typeof checkDealerRef>>>([]);
  const refTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRef = (v: string, now = false) => {
    if (refTimer.current) clearTimeout(refTimer.current);
    const run = async () => setDupes(v.trim() ? await checkDealerRef(v, init?.id) : []);
    if (now) run(); else refTimer.current = setTimeout(run, 500);
  };
  useEffect(() => { if (d?.dealer_ref) checkRef(d.dealer_ref, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // المدير بيترجم طلبية لسا ما انوافق عليها
  const translating = edit && isGm && !init?.approved && !init?.cancelled;
  const [state, run, pending] = useActionState(edit ? updateOrder : createOrder, {} as FS);
  const [, start] = useTransition();
  useEffect(() => { if (state.error) onFailed(); }, [state, onFailed]);
  // الإرسال بدون ما ينمسح النموذج: إذا رجع خطأ بيضل كل اللي انكتب
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (!f.reportValidity()) return;
    const fd = new FormData(f, (e.nativeEvent as SubmitEvent).submitter ?? undefined);
    onSubmitted();
    start(() => run(fd));
  };
  const [dealer, setDealer] = useState({ name: d?.cust_name ?? "", phone: d?.cust_phone ?? "" });
  const [statement, setStatement] = useState(d?.statement ?? "");
  const [items, setItems] = useState<ItemRow[]>(d?.items ?? []);
  const [fabrics, setFabrics] = useState<FabricRow[]>(d?.fabrics?.length ? d!.fabrics : []);
  // الافتراضي للطلبية الجديدة: سعر لكل جزء
  const [mode, setMode] = useState<"total" | "lines">(d?.price_mode === "total" ? "total" : d?.price_mode === "lines" || !edit ? "lines" : "total");
  const [total, setTotal] = useState(String(d?.sale_price ?? ""));
  const [prices, setPrices] = useState<PriceRow[]>(d?.prices?.length ? d!.prices : []);
  const [dismissed, setDismissed] = useState<string[]>([]);
  // الأجزاء بتنزل لحالها بخانات السعر: البيان الرئيسي + كل خيار إضافي (والسعر المكتوب بيضل)
  const auto = !prices.length || prices.some((p) => p.src);
  useEffect(() => {
    if (mode !== "lines" || !auto) return;
    const want = [{ src: "main", name: statement.trim() || "الطلبية الأساسية" }, ...items.map((x, i) => ({ src: `item:${i}`, name: x.name.trim() })).filter((x) => x.name)].filter((x) => !dismissed.includes(x.src));
    setPrices((prev) => {
      const next = [...want.map((w) => ({ name: w.name, price: prev.find((p) => p.src === w.src)?.price ?? "", src: w.src })), ...prev.filter((p) => !p.src)];
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
  }, [mode, auto, statement, items, dismissed]);
  const [loaded, setLoaded] = useState(d?.loaded ?? "none");
  const [sold, setSold] = useState(d?.sold ?? "none");
  const linesTotal = prices.reduce((a, p) => a + (Number(p.price) || 0), 0);
  const sale = mode === "lines" ? linesTotal : Number(total) || 0;

  const setItem = (i: number, p: Partial<ItemRow>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const setFab = (i: number, p: Partial<FabricRow>) => setFabrics(fabrics.map((x, j) => (j === i ? { ...x, ...p } : x)));
  // إذا غيّرت اسم خانة جاية من الأجزاء بتصير خانة عادية (ما بتتغيّر لحالها) — وبيضل في خانات تلقائية غيرها
  const setPrice = (i: number, p: Partial<PriceRow>) => {
    const x = prices[i];
    if (p.name !== undefined && x?.src) setDismissed((dd) => [...dd, x.src!]);
    setPrices(prices.map((y, j) => (j === i ? { ...y, ...p, ...(p.name !== undefined ? { src: undefined } : {}) } : y)));
  };
  const removePrice = (i: number) => { const x = prices[i]; if (x?.src) setDismissed((dd) => [...dd, x.src!]); setPrices(prices.filter((_, j) => j !== i)); };
  const toLines = () => {
    if (!prices.length) setPrices([{ name: statement || "الطلبية الأساسية", price: total }, ...items.filter((x) => x.name.trim()).map((x) => ({ name: x.name, price: "" }))]);
    setMode("lines");
  };

  return (
    <PendingProvider value={pending}><form ref={formRef} onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {edit ? <input type="hidden" name="id" value={init!.id} /> : null}
      <input type="hidden" name="items_json" value={JSON.stringify(items.filter((x) => x.name.trim()))} />
      <input type="hidden" name="fabrics_json" value={JSON.stringify(fabrics.filter((x) => x.fabric_name.trim()))} />
      <input type="hidden" name="prices_json" value={JSON.stringify(mode === "lines" ? prices.filter((x) => x.name.trim() || Number(x.price)) : [])} />
      <input type="hidden" name="price_mode" value={mode} />
      <input type="hidden" name="sale_price" value={String(sale)} />

      <div className="grid g2">
        <div className="card">
          <h2>1 · الوسيط</h2>
          <div className="frm">
            <label className="fld">اسم الوسيط
              <input className="inp" name="customer_name" list="kh-custs" value={dealer.name} required placeholder="اكتب أو اختر من التجار"
                onChange={(e) => { const c = customers.find((x) => x.name === e.target.value); setDealer(c ? { name: c.name, phone: c.phone ?? "" } : { ...dealer, name: e.target.value }); }} />
              <datalist id="kh-custs">{customers.map((c) => <option key={c.id} value={c.name}>{c.phone ?? ""}</option>)}</datalist>
            </label>
            <label className="fld">هاتف الوسيط<input className="inp" name="phone" dir="ltr" value={dealer.phone} onChange={(e) => setDealer({ ...dealer, phone: e.target.value })} /></label>
            <label className="fld full">رقم طلبية الزبون *<input className="inp" name="dealer_ref" dir="ltr" required defaultValue={d?.dealer_ref ?? ""} placeholder="رقم الطلبية عند التاجر — هو الرقم المعتمد بكل المعاملات" onChange={(e) => checkRef(e.target.value)} onBlur={(e) => checkRef(e.target.value, true)} />
              {dupes.length ? (
                <span className="dup-warn">⚠ هاد الرقم مسجّل لطلبية ثانية: {dupes.map((x) => (
                  <a key={x.id} href={`/orders/${x.id}`} target="_blank" rel="noopener">انقر هنا لعرض الطلبية السابقة ({x.code}{x.statement ? ` — ${x.statement}` : ""}{x.cancelled ? " · ملغية" : ""})</a>
                ))}</span>
              ) : null}</label>
          </div>
        </div>
        <div className="card">
          <h2>2 · الزبون (للتوصيل)</h2>
          <div className="frm">
            <label className="fld">اسم الزبون<input className="inp" name="end_name" defaultValue={d?.end_name ?? ""} /></label>
            <label className="fld">الهاتف<input className="inp" name="end_phone" dir="ltr" defaultValue={d?.end_phone ?? ""} /></label>
            <label className="fld">هاتف ثاني<input className="inp" name="end_phone2" dir="ltr" defaultValue={d?.end_phone2 ?? ""} /></label>
            <label className="fld">أجرة الشوفير<input className="inp num" type="number" name="driver_fee" min="0" step="any" defaultValue={d?.driver_fee ?? ""} /></label>
            <label className="fld full">العنوان الكامل
              <textarea name="end_address_full" rows={3} defaultValue={[d?.end_city, d?.end_address, d?.end_location].filter(Boolean).join("\n")} />
            </label>
            <label className="fld full">ملاحظات التوصيل<textarea name="delivery_notes" rows={3} defaultValue={d?.delivery_notes ?? ""} /></label>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="hd"><h2>3 · الطلبية</h2><span className="sub">رمز المصنع (للقماش والموردين): <b className="num">{edit ? init!.code : nextCode}</b></span></div>
        <div className="frm">
          <label className="fld">تاريخ الطلبية<input className="inp" type="date" name="order_date" defaultValue={d?.order_date ?? todayStr} required /></label>
          <label className="fld" style={{ gridColumn: "span 2" }}>البيان الرئيسي<input className="inp" name="statement" value={statement} onChange={(e) => setStatement(e.target.value)} placeholder="مثال: طقم كنب مخمل رمادي" required /></label>
          <label className="fld">عدد القطع<input className="inp num" type="number" name="qty" min="0.25" step="0.25" defaultValue={d?.qty ?? 1} required /></label>
          <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" name="urgent" defaultChecked={d?.urgent} /> مستعجلة</label>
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
            <Flag name="mfg_ready" label="جاهزة التصنيع" value={d?.mfg_ready} />
            <Flag name="loaded" label="تحميل الطلبية" value={d?.loaded} onChange={setLoaded} />
            <Flag name="sold" label="بيع الطلبية" value={d?.sold} onChange={setSold} />
            <label className="fld">تاريخ التحميل<input className="inp" type="date" name="load_date" defaultValue={d?.load_date ?? (loaded === "yes" ? todayStr : "")} key={"l" + loaded} /></label>
            <label className="fld">تاريخ البيع<input className="inp" type="date" name="sale_date" defaultValue={d?.sale_date ?? (sold === "yes" ? todayStr : "")} key={"s" + sold} /></label>
          </div>
        ) : null}
        <ApprovalBox init={init} />
        <div className="grid g2">
          <div className="fld" lang="he">الطلبية بالعبري
            <RichEditor name="details_he" initial={d?.details_he} placeholder="כל מה שהלקוח הזמין: פריטים, מידות, צבעים, חומרים, הערות…" />
          </div>
          <div className="fld">ترجمة الطلبية
            <RichEditor name="details" initial={d?.details} placeholder="ترجمة الطلبية: القطع، القياسات، الألوان، الخامات، الملاحظات…" />
          </div>
        </div>
        <div className="grid g2">
          <div className="fld">طلبية النجار
            <RichEditor name="carpenter_details" initial={d?.carpenter_details} placeholder="القطع، الأبعاد، نوع الخشب، اللون، الملاحظات…" />
            <DrawingPad name="carpenter_drawing" initial={d?.carpenter_drawing} />
          </div>
          <div className="fld">طلبية القصيص
            <RichEditor name="cutter_details" initial={d?.cutter_details} placeholder="القماش، القياسات، عدد القطع، الملاحظات…" />
            <DrawingPad name="cutter_drawing" initial={d?.cutter_drawing} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="hd"><h2>4 · القماش</h2><a href="/finance/suppliers?v=new" target="_blank" className="btn sm">＋ مورد جديد</a></div>
        {fabrics.map((f, i) => (
          <div key={i} className="fab-row">
            {f.supplier_id && (i === 0 || fabrics[i - 1].supplier_id !== f.supplier_id) && fabrics.filter((x) => x.supplier_id === f.supplier_id).length > 1 ? (
              <div className="fab-grp">🧵 {suppliers.find((x) => x.id === f.supplier_id)?.name} · {fabrics.filter((x) => x.supplier_id === f.supplier_id).length} أنواع قماش</div>
            ) : null}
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
                <label className="fld">تاريخ الطلب<input className="inp" type="date" value={f.order_date} onChange={(e) => setFab(i, { order_date: e.target.value })} /></label>
                <label className="fld">متى بيوصل؟<input className="inp" type="date" value={f.expected_date} onChange={(e) => setFab(i, { expected_date: e.target.value })} /></label>
                <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" checked={f.received} onChange={(e) => setFab(i, { received: e.target.checked })} /> وصل القماش</label>
              </>) : null}
            </div>
            <div className="fl" style={{ gap: 6 }}>
              {f.supplier_id ? (
                <button type="button" className="btn sm" onClick={() => {
                  // قماش ثاني من نفس المورد: بيتحط تحته بنفس المورد وحالة الطلب ومواعيدها
                  let k = i; while (k + 1 < fabrics.length && fabrics[k + 1].supplier_id === f.supplier_id) k++;
                  const n = { ...emptyFabric(), supplier_id: f.supplier_id, available: f.available, order_date: f.order_date, expected_date: f.expected_date };
                  setFabrics([...fabrics.slice(0, k + 1), n, ...fabrics.slice(k + 1)]);
                }}>＋ نوع قماش ثاني من نفس المورد</button>
              ) : null}
              <button type="button" className="btn sm dng" onClick={() => setFabrics(fabrics.filter((_, j) => j !== i))}>✕ حذف هالقماش</button>
            </div>
          </div>
        ))}
        <button type="button" className="btn sm" style={{ alignSelf: "start" }} onClick={() => setFabrics([...fabrics, emptyFabric()])}>＋ إضافة قماش</button>
      </div>

      <div className="grid g2">
        {isGm ? (
          <div className="card">
            <h2>5 · التسليم والملاحظات</h2>
            <div className="frm">
              <label className="fld full">موعد التسليم<input className="inp" type="date" name="due_date" defaultValue={d?.due_date ?? dueDefault} /></label>
              <label className="fld full">ملاحظات الطلبية<textarea name="notes" rows={9} style={{ minHeight: 200 }} defaultValue={d?.notes ?? ""} /></label>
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
                  <button type="button" className="btn sm dng" onClick={() => removePrice(i)} aria-label="حذف">✕</button>
                </div>
              ))}
              <button type="button" className="btn sm" onClick={() => setPrices([...prices, { name: "", price: "" }])}>＋ إضافة خانة سعر</button>
            </div>
          )}
          <div className="rowb" style={{ background: "var(--side)", borderRadius: 10, padding: "8px 12px" }}><b>المجموع</b><b className="num">{n(sale)} ₪</b></div>
          {!edit ? (
            <div className="frm">
              <label className="fld">العربون ₪<input className="inp" type="number" min="0" step="any" name="deposit" defaultValue={0} /></label>
              <label className="fld">طريقة الدفع<select className="sel" name="deposit_method"><option value="cash">نقد</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></label>
            </div>
          ) : null}
        </div>
      </div>

      {edit && !translating ? <div className="card"><label className="fld">سبب التعديل<textarea name="reason" required placeholder="مثال: الزبون غيّر لون القماش ل بيج" /></label></div> : null}
      {state.error ? <div className="msg-er">{state.error}</div> : null}
      <div className="acts">
        <Submit className="btn gold">{translating ? "✓ حفظ الترجمة بدون موافقة" : edit ? "✓ حفظ التعديلات" : "✓ حفظ وإنشاء الطلبية"}</Submit>
        {translating ? <button type="submit" name="approve" value="1" className="btn pri">✓ حفظ الترجمة والموافقة على الطلبية</button> : null}
      </div>
    </form></PendingProvider>
  );
}

/** مربع حالة موافقة المدير على الطلبية (بانتظار / وافق / رفض). */
function ApprovalBox({ init }: { init?: OrderInit }) {
  const st = !init ? "new" : init.cancelled && !init.approved ? "no" : init.approved ? "ok" : "wait";
  const look: Record<string, [string, string, string]> = {
    new: ["#efe6d6", "#6b5a48", "⏳ بانتظار موافقة المدير"],
    wait: ["#f8ebd0", "#9a6a15", "⏳ بانتظار موافقة المدير"],
    ok: ["#e3f1ea", "#2f7d5b", `✓ وافق المدير على الطلبية${init?.approved_by ? ` — ${init.approved_by}` : ""}${init?.approved_at ? ` · ${init.approved_at.slice(0, 10)}` : ""}`],
    no: ["#f6e3e3", "#a33a3a", "✕ المدير رفض الطلبية"],
  };
  const [bg, fg, text] = look[st];
  return (
    <div role="status" style={{ background: bg, color: fg, border: `1px solid ${fg}33`, borderRadius: 12, padding: "10px 14px", fontWeight: 700 }}>
      {text}
    </div>
  );
}
