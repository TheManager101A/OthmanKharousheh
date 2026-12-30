"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { drawGet, drawNew } from "@/app/draw/actions";
import { recognizeNumber } from "@/lib/digits";

const W0 = 900, H0 = 360, MAXW = 1600;
const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#b8893f"];
type Pt = { x: number; y: number };
type Mode = "pen" | "num" | "text" | "measure" | "eraser";
type Seg = { a: Pt; b: Pt };
const r2d = (r: number) => (r * 180) / Math.PI;

/** هل الخطّ المرسوم مستقيم تقريباً؟ (أبعد نقطة عن الخط الواصل بين أوله وآخره صغيرة) */
function straightish(pts: Pt[]) {
  if (pts.length < 3) return false;
  const a = pts[0], b = pts[pts.length - 1], L = Math.hypot(b.x - a.x, b.y - a.y);
  if (L < 25) return false;
  const dev = Math.max(...pts.map((p) => Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / L));
  return dev < Math.max(5, L * 0.06);
}
/** تقريب زاوية الخط لأقرب 0/45/90… إذا كانت قريبة. */
function snapEnd(a: Pt, b: Pt, tol = 7): Pt {
  const L = Math.hypot(b.x - a.x, b.y - a.y), ang = r2d(Math.atan2(b.y - a.y, b.x - a.x));
  const near = Math.round(ang / 45) * 45;
  if (Math.abs(ang - near) > tol) return b;
  const r = (near * Math.PI) / 180;
  return { x: a.x + L * Math.cos(r), y: a.y + L * Math.sin(r) };
}

/** Free drawing pad (sketches, measurements). Saves a PNG into a hidden field; empty when nothing is drawn. */
export function DrawingPad({ name, initial }: { name: string; initial?: string | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const history = useRef<ImageData[]>([]);
  // مقاس اللوحة بيتبع مقاس الرسمة (رسمة الآيباد بتيجي على قد شاشته)
  const [dim, setDim] = useState({ w: W0, h: H0 });
  const dimRef = useRef(dim);
  const paint = (img: HTMLImageElement, after?: () => void) => {
    const k = img.naturalWidth > MAXW ? MAXW / img.naturalWidth : 1;
    const w = Math.round(img.naturalWidth * k) || W0, h = Math.round(img.naturalHeight * k) || H0;
    const c = cv.current; if (!c) return;
    c.width = w; c.height = h; dimRef.current = { w, h }; setDim({ w, h });
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    history.current = [];
    after?.();
  };
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [mode, setMode] = useState<Mode>("pen");
  const eraser = mode === "eraser";
  const [fix, setFix] = useState(true);
  const [pxm, setPxm] = useState(300); // كم بكسل = 1 متر
  const [mLen, setMLen] = useState("100");
  const [mAng, setMAng] = useState("90");
  const [mRel, setMRel] = useState(true);
  const stroke = useRef<Pt[]>([]);
  const snap = useRef<ImageData | null>(null);
  const lastSeg = useRef<Seg | null>(null);
  const numStrokes = useRef<Pt[][]>([]);
  const numSnap = useRef<ImageData | null>(null);
  const numHist = useRef(0);
  const numTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [data, setData] = useState(initial ?? "");
  const [open, setOpen] = useState(!!initial);
  const [tab, setTab] = useState<{ token: string; qr: string; url: string; at: string | null } | null>(null);

  // الرسم من الجهاز اللوحي: كل ثانيتين بنجيب آخر رسمة وبنحطها بالمربع
  useEffect(() => {
    if (!tab) return;
    const iv = setInterval(async () => {
      const r = await drawGet(tab.token);
      if (r.image && r.at && r.at !== tab.at) {
        setTab((t) => (t ? { ...t, at: r.at } : t));
        const ctx = cv.current?.getContext("2d");
        if (!ctx) return;
        const img = new Image();
        img.onload = () => paint(img, () => setData(cv.current!.toDataURL("image/png")));
        img.src = r.image;
      }
    }, 2000);
    return () => clearInterval(iv);
  }, [tab]);
  const startTablet = async () => {
    const token = await drawNew();
    if (!token) { alert("ما قدرت أبلّش جلسة الرسم"); return; }
    const url = `${window.location.origin}/draw/${token}`;
    setTab({ token, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 240 }), at: null });
  };
  const closePad = () => {
    if (data && !confirm("إغلاق مربع الرسم؟ الرسمة رح تنمسح من الطلبية.")) return;
    if (!data && !confirm("إغلاق مربع الرسم؟")) return;
    setData(""); setTab(null); setOpen(false); history.current = [];
  };

  useEffect(() => {
    if (!open) return;
    const c = cv.current!, ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    if (initial) { const img = new Image(); img.onload = () => paint(img); img.src = initial; }
  }, [open, initial]);

  const pos = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * dimRef.current.w, y: ((e.clientY - r.top) / r.height) * dimRef.current.h };
  };
  const save = () => setData(cv.current!.toDataURL("image/png"));
  const ctx2 = () => cv.current!.getContext("2d")!;
  const pushHist = () => { const h = ctx2().getImageData(0, 0, dimRef.current.w, dimRef.current.h); history.current.push(h); if (history.current.length > 40) history.current.shift(); return h; };
  const cm = (px: number) => Math.round((px / pxm) * 100);
  /** خط مستقيم مع رقم طوله بالسنتيمتر. */
  const measured = (a: Pt, b: Pt, label = true) => {
    const ctx = ctx2();
    ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    if (!label) return;
    const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 8) return;
    const t = `${cm(L)} سم`, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
    ctx.font = "bold 15px system-ui, sans-serif"; const w = ctx.measureText(t).width;
    const tx = mx + nx * 16, ty = my + ny * 16;
    ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillRect(tx - w / 2 - 4, ty - 11, w + 8, 20);
    ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t, tx, ty);
  };
  const finishNumbers = () => {
    numTimer.current = null;
    const strokes = numStrokes.current; numStrokes.current = [];
    if (!strokes.length || !numSnap.current) return;
    const txt = recognizeNumber(strokes);
    const all = strokes.flat(), x0 = Math.min(...all.map((p) => p.x)), y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y));
    const ctx = ctx2();
    ctx.putImageData(numSnap.current, 0, 0);
    history.current.splice(history.current.length - numHist.current + 1); // خطوة تراجع وحدة للرقم كله
    numSnap.current = null; numHist.current = 0;
    const h = Math.max(16, y1 - y0);
    ctx.font = `bold ${Math.round(h)}px system-ui, sans-serif`; ctx.fillStyle = color; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
    ctx.fillText(txt, x0, y1 + h * 0.08);
    save();
  };
  const down = (e: React.PointerEvent) => {
    const p = pos(e);
    if (mode === "text") {
      const t = window.prompt("اكتب النص أو الرقم:");
      if (t && t.trim()) { pushHist(); const ctx = ctx2(); ctx.font = `bold ${size * 6 + 6}px system-ui, sans-serif`; ctx.fillStyle = color; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(t.trim(), p.x, p.y); save(); }
      return;
    }
    if (mode === "num") {
      if (numTimer.current) clearTimeout(numTimer.current);
      const h = pushHist();
      if (!numSnap.current) { numSnap.current = h; numHist.current = 0; }
      numHist.current++;
    } else snap.current = pushHist();
    drawing.current = true;
    // خط القياس بيكمل من آخر خط إذا بلّشت قريب من نهايته
    const ls = lastSeg.current;
    last.current = mode === "measure" && ls && Math.hypot(ls.b.x - p.x, ls.b.y - p.y) < 18 ? ls.b : p;
    stroke.current = [last.current];
    cv.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const ctx = ctx2(), p = pos(e);
    if (mode === "measure") {
      const a = stroke.current[0]; ctx.putImageData(snap.current!, 0, 0);
      const b = snapEnd(a, p, 5); stroke.current = [a, b]; measured(a, b);
      return;
    }
    ctx.strokeStyle = eraser ? "#fff" : color; ctx.lineWidth = eraser ? size * 6 : size; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p; stroke.current.push(p);
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const pts = stroke.current;
    if (mode === "measure" && pts.length === 2) lastSeg.current = { a: pts[0], b: pts[1] };
    if (mode === "pen" && fix && straightish(pts)) {
      // تصحيح الخط الأعوج لخط مستقيم
      const a = pts[0], b = snapEnd(a, pts[pts.length - 1]);
      ctx2().putImageData(snap.current!, 0, 0); measured(a, b, false); lastSeg.current = { a, b };
    }
    if (mode === "num") { numStrokes.current.push(pts); numTimer.current = setTimeout(finishNumbers, 900); return; }
    save();
  };
  /** خط بطول وزاوية محددين، من نهاية آخر خط (الزاوية عن الخط السابق) أو من نص اللوحة. */
  const drawExact = () => {
    const L = (Number(mLen) / 100) * pxm, A = Number(mAng) || 0;
    if (!(L > 0)) return;
    const ls = lastSeg.current;
    const a = ls ? ls.b : { x: dimRef.current.w * 0.25, y: dimRef.current.h * 0.75 };
    const base = ls && mRel ? Math.atan2(ls.b.y - ls.a.y, ls.b.x - ls.a.x) : 0;
    const ang = base - (A * Math.PI) / 180; // الزاوية الموجبة لفوق/عكس عقارب الساعة
    const b = { x: a.x + L * Math.cos(ang), y: a.y + L * Math.sin(ang) };
    pushHist(); measured(a, b); lastSeg.current = { a, b }; save();
  };
  const undo = () => { const h = history.current.pop(); if (h) { cv.current!.getContext("2d")!.putImageData(h, 0, 0); lastSeg.current = null; save(); } };
  const clear = () => { const ctx = cv.current!.getContext("2d")!; history.current.push(ctx.getImageData(0, 0, dimRef.current.w, dimRef.current.h)); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, dimRef.current.w, dimRef.current.h); setData(""); };

  if (!open) return <button type="button" className="btn sm" onClick={() => setOpen(true)}>✏️ رسم حر</button>;
  return (
    <div className="pad">
      <div className="rt-bar">
        <b style={{ fontSize: 12.5 }}>✏️ رسم حر</b><span className="rt-sep" />
        {COLORS.map((c) => <button key={c} type="button" className="rt-c" style={{ background: c, outline: !eraser && color === c ? "2px solid var(--br)" : undefined }} onClick={() => { setColor(c); if (eraser) setMode("pen"); }} />)}
        <select className="rt-s" value={size} onChange={(e) => setSize(Number(e.target.value))}><option value={2}>رفيع</option><option value={3}>عادي</option><option value={6}>عريض</option></select>
        <span className="rt-sep" />
        {([["pen", "✏️ قلم"], ["num", "🔢 كتابة أرقام"], ["text", "T نص"], ["measure", "📏 قياس"], ["eraser", "ممحاة"]] as [Mode, string][]).map(([m, l]) => (
          <button key={m} type="button" className="rt-b" style={mode === m ? { background: "var(--brs)", fontWeight: 700 } : undefined} onClick={() => setMode(m)}
            title={m === "num" ? "اكتب الرقم بالماوس وبيتحوّل لرقم واضح" : m === "text" ? "اضغط مكان بالرسمة واكتب بالكيبورد" : m === "measure" ? "ارسم خط مستقيم وبيبيّن طوله، أو حدد الطول والزاوية" : undefined}>{l}</button>
        ))}
        {mode === "pen" ? <label className="rt-b" style={{ display: "inline-flex", gap: 4, alignItems: "center" }} title="الخط الأعوج بيصير مستقيم لحاله"><input type="checkbox" checked={fix} onChange={(e) => setFix(e.target.checked)} />تصحيح الخطوط</label> : null}
        <button type="button" className="rt-b" onClick={undo}>↶ تراجع</button>
        <button type="button" className="rt-b" onClick={clear}>مسح الكل</button>
        <button type="button" className="rt-b" onClick={startTablet}>📱 ارسم من الجهاز اللوحي</button>
        <button type="button" className="rt-b" onClick={closePad} title="إغلاق مربع الرسم" style={{ marginInlineStart: "auto", color: "var(--er)", fontWeight: 700 }}>✕</button>
      </div>
      {mode === "measure" ? (
        <div className="rt-bar" style={{ gap: 8, flexWrap: "wrap" }}>
          <span className="sub">اسحب لترسم خط بقياسه، أو:</span>
          <label className="fl" style={{ gap: 4 }}>الطول<input className="inp num" type="number" min={1} value={mLen} onChange={(e) => setMLen(e.target.value)} style={{ width: 80, height: 30 }} />سم</label>
          <label className="fl" style={{ gap: 4 }}>الزاوية<input className="inp num" type="number" value={mAng} onChange={(e) => setMAng(e.target.value)} style={{ width: 70, height: 30 }} />°</label>
          <label className="fl" style={{ gap: 4 }}><input type="checkbox" checked={mRel} onChange={(e) => setMRel(e.target.checked)} />عن الخط السابق (90 = متعامد)</label>
          <button type="button" className="btn sm pri" onClick={drawExact}>＋ ارسم الخط</button>
          <span className="rt-sep" />
          <label className="fl" style={{ gap: 4 }} title="مقياس الرسم">1 متر =<input className="inp num" type="number" min={20} max={2000} value={pxm} onChange={(e) => setPxm(Math.max(20, Number(e.target.value) || 300))} style={{ width: 75, height: 30 }} />نقطة</label>
        </div>
      ) : null}
      {tab ? (
        <div className="pad-tablet">
          <img src={tab.qr} alt="QR" />
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <b>صوّر الرمز بالآيباد أو التابلت وارسم هناك</b>
            <span className="sub" style={{ textAlign: "start" }}>الرسمة بتظهر هون لحالها أول بأول. الرابط شغال 3 ساعات.</span>
            <a href={tab.url} target="_blank" rel="noopener" className="num" dir="ltr" style={{ fontSize: 12, color: "var(--br)", wordBreak: "break-all" }}>{tab.url}</a>
            <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setTab(null)}>إيقاف الربط</button>
          </div>
        </div>
      ) : null}
      <canvas ref={cv} width={dim.w} height={dim.h} className="pad-cv" style={{ cursor: mode === "text" ? "text" : "crosshair", touchAction: "none", aspectRatio: `${dim.w} / ${dim.h}`, width: `min(100%, calc(70vh * ${dim.w / dim.h}))`, margin: "0 auto" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
      <input type="hidden" name={name} value={data} />
    </div>
  );
}
