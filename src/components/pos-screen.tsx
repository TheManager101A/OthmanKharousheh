"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { posCheckout, requestDiscount, type CartLine } from "@/app/(app)/pos/actions";

type P = { id: string; name: string; price: number; stock: number; barcode: string | null };
const fmt = (n: number) => Math.round(n || 0).toLocaleString("en-US");

export function PosScreen({ products, customers, vat, canEdit, canApprove }: { products: P[]; customers: string[]; vat: { w: number; i: number }; canEdit: boolean; canApprove: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cust, setCust] = useState("");
  const [reg, setReg] = useState("w");
  const [pay, setPay] = useState("cash");
  const [disc, setDisc] = useState(0);
  const [custom, setCustom] = useState({ open: false, name: "", price: "" });
  const [msg, setMsg] = useState<{ t: "ok" | "er"; m: string } | null>(null);

  const list = products.filter((p) => !q || p.name.includes(q) || p.barcode === q);
  const sub = cart.reduce((a, i) => a + i.qty * i.price, 0);
  const tot = sub * (1 - disc / 100);
  const rate = reg === "i" ? vat.i : vat.w;
  const vatAmt = tot - tot / (1 + rate / 100);
  const maxDisc = canApprove ? 100 : 10;

  const add = (p: P) => {
    const c = cart.find((x) => x.pid === p.id);
    if ((c?.qty ?? 0) >= p.stock) return setMsg({ t: "er", m: "لا يوجد مخزون كافٍ" });
    setCart(c ? cart.map((x) => (x.pid === p.id ? { ...x, qty: x.qty + 1 } : x)) : [...cart, { pid: p.id, name: p.name, price: p.price, qty: 1 }]);
  };
  const changeQty = (i: number, d: number) => {
    const l = cart[i]; const p = products.find((x) => x.id === l.pid);
    if (d > 0 && p && l.qty >= p.stock) return setMsg({ t: "er", m: "لا يوجد مخزون كافٍ" });
    const nq = l.qty + d;
    setCart(nq <= 0 ? cart.filter((_, k) => k !== i) : cart.map((x, k) => (k === i ? { ...x, qty: nq } : x)));
  };
  const checkout = () => start(async () => {
    const r = await posCheckout(cart, cust, reg, disc, pay);
    if (r.error) return setMsg({ t: "er", m: r.error });
    setCart([]); setDisc(0); setCust("");
    router.push(`/orders/${r.id}/print?doc=invoice`);
  });

  return (
    <div className="grid g21">
      <div className="card">
        <div className="fl">
          <input className="inp" style={{ flex: "1 1 200px" }} placeholder="ابحث عن منتج أو امسح الباركود…" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { const p = products.find((x) => x.barcode === q); if (p) { add(p); setQ(""); } } }} autoFocus />
          {canEdit ? <button type="button" className="btn sm" onClick={() => setCustom({ ...custom, open: !custom.open })}>＋ بند حر</button> : null}
        </div>
        {custom.open ? (
          <div className="fl" style={{ background: "var(--side)", borderRadius: 12, padding: 10 }}>
            <input className="inp" placeholder="الوصف" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} style={{ flex: 1 }} />
            <input className="inp" type="number" min="1" placeholder="السعر ₪" value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} style={{ width: 120 }} />
            <button type="button" className="btn sm pri" onClick={() => { if (custom.name && Number(custom.price) > 0) { setCart([...cart, { pid: null, name: custom.name, price: Number(custom.price), qty: 1 }]); setCustom({ open: false, name: "", price: "" }); } }}>إضافة</button>
          </div>
        ) : null}
        {products.length === 0 ? <div className="empty">لا منتجات بعد — أضفها من تبويب «المنتجات»</div> : (
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
            {list.map((p) => (
              <button key={p.id} type="button" className="kpi" disabled={!canEdit || p.stock <= 0} onClick={() => add(p)} style={{ cursor: "pointer", textAlign: "start", opacity: p.stock <= 0 ? 0.45 : 1 }}>
                <span style={{ color: "var(--tx)", fontWeight: 600, fontSize: 13.5 }}>{p.name}</span><b style={{ fontSize: 18 }}>{fmt(p.price)} ₪</b><small>المخزون: {p.stock}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="card" style={{ background: "var(--wal)", color: "#e9dfd0", borderColor: "var(--wal)", alignSelf: "start" }}>
        <h2 style={{ color: "#f6ebd8" }}>السلة</h2>
        {cart.length === 0 ? <span style={{ color: "#c9b79a", fontSize: 13 }}>السلة فارغة — اضغط على منتج</span> : cart.map((i, k) => (
          <div key={k} className="rowb" style={{ borderBottom: "1px solid var(--wal3)", padding: "6px 0" }}>
            <span style={{ flex: "1 1 120px" }}>{i.name}<div style={{ fontSize: 12, color: "#c9b79a" }}>{fmt(i.price)} ₪</div></span>
            <span className="acts"><button type="button" className="btn sm" onClick={() => changeQty(k, -1)}>−</button><b className="num">{i.qty}</b><button type="button" className="btn sm" onClick={() => changeQty(k, 1)}>＋</button></span>
          </div>
        ))}
        <input className="inp" list="pos-custs" placeholder="اسم الزبون (اختياري)" value={cust} onChange={(e) => setCust(e.target.value)} />
        <datalist id="pos-custs">{customers.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="frm">
          <select className="sel" value={reg} onChange={(e) => setReg(e.target.value)}><option value="w">الضفة الغربية — {vat.w}%</option><option value="i">الداخل — {vat.i}%</option></select>
          <select className="sel" value={pay} onChange={(e) => setPay(e.target.value)}><option value="cash">نقد</option><option value="card">بطاقة</option><option value="cheque">شيك</option><option value="transfer">تحويل</option><option value="credit">آجل</option></select>
        </div>
        <label className="fld" style={{ color: "#c9b79a" }}>خصم % (حتى {maxDisc}% بدون موافقة)<input className="inp" type="number" min="0" max="100" value={disc} onChange={(e) => setDisc(Math.max(0, Math.min(100, Number(e.target.value))))} /></label>
        {disc > maxDisc ? <button type="button" className="btn sm gold" disabled={pending} onClick={() => start(async () => { const r = await requestDiscount(cust, disc, tot); setMsg({ t: r.error ? "er" : "ok", m: r.error ?? r.ok ?? "" }); })}>إرسال طلب موافقة على الخصم للمدير</button> : null}
        <div className="rowb"><span style={{ color: "#c9b79a", fontSize: 13 }}>منها ضريبة {rate}%</span><b className="num">{fmt(vatAmt)} ₪</b></div>
        <div className="rowb"><span>الإجمالي</span><b className="num" style={{ fontSize: 24, color: "var(--br2)" }}>{fmt(tot)} ₪</b></div>
        {msg ? <div className={msg.t === "ok" ? "msg-ok" : "msg-er"}>{msg.m}</div> : null}
        <div className="acts">
          <button type="button" className="btn sm" onClick={() => { setCart([]); setDisc(0); }}>تفريغ</button>
          <button type="button" className="btn gold" style={{ flex: 1 }} disabled={!cart.length || !canEdit || pending || disc > maxDisc} onClick={checkout}>{pending ? "جارٍ…" : "✓ إتمام البيع"}</button>
        </div>
      </div>
    </div>
  );
}
