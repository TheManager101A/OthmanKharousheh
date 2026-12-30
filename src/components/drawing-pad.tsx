"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recognizeNumber } from "@/lib/digits";

/** مساحة الرسم كبيرة وبتتحرك فيها؛ وعند الحفظ بنقص الرسمة على قد المرسوم. */
const CW = 2400, CH = 1400, MAXW = 2400;
const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#b8893f"];
const PXM = 150; // مقياس الرسم الافتراضي: 1 متر = 150 نقطة
type Pt = { x: number; y: number };
type Mode = "pen" | "line" | "write" | "text" | "pan" | "eraser";
type Seg = { a: Pt; b: Pt };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const AR_DIGITS: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };

/** هل الخط المرسوم بالقلم مستقيم تقريباً؟ */
function straightish(pts: Pt[]) {
  if (pts.length < 3) return false;
  const a = pts[0], b = pts[pts.length - 1], L = dist(a, b);
  if (L < 25) return false;
  const dev = Math.max(...pts.map((p) => Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / L));
  return dev < Math.max(5, L * 0.06);
}
/** تقريب اتجاه الخط: أفقي/عمودي/45°، أو متعامد/على امتداد الخط اللي بلّش من طرفه. */
function snapDir(a: Pt, b: Pt, ref: Seg | null, tol = 6): { p: Pt; tag: string } {
  const L = dist(a, b), ang = Math.atan2(b.y - a.y, b.x - a.x);
  const cands: [number, string][] = [];
  for (let k = -4; k <= 4; k++) cands.push([(k * Math.PI) / 4, k % 2 === 0 ? (k % 4 === 0 ? "أفقي" : "عمودي") : "45°"]);
  if (ref) {
    const r = Math.atan2(ref.b.y - ref.a.y, ref.b.x - ref.a.x);
    cands.push([r + Math.PI / 2, "متعامد ⟂"], [r - Math.PI / 2, "متعامد ⟂"], [r, "امتداد"], [r + Math.PI, "امتداد"]);
  }
  let best: [number, string] | null = null, bd = Infinity;
  cands.forEach(([c, t]) => { let d = Math.abs(((ang - c + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (t.startsWith("متعامد")) d -= 0.01; if (d < bd) { bd = d; best = [c, t]; } });
  if (!best || bd > (tol * Math.PI) / 180) return { p: b, tag: "" };
  const [c, t] = best as [number, string];
  return { p: { x: a.x + L * Math.cos(c), y: a.y + L * Math.sin(c) }, tag: t };
}

/** متعامد دائماً: على الخط اللي بلّش من طرفه، أو أفقي/عمودي إذا ما في خط. */
function orthoDir(a: Pt, b: Pt, ref: Seg | null): { p: Pt; tag: string } {
  const r = ref ? Math.atan2(ref.b.y - ref.a.y, ref.b.x - ref.a.x) : 0;
  const ux = Math.cos(r), uy = Math.sin(r), vx = -uy, vy = ux, dx = b.x - a.x, dy = b.y - a.y;
  if (ref) { const t = dx * vx + dy * vy; return { p: { x: a.x + vx * t, y: a.y + vy * t }, tag: "متعامد ⟂" }; }
  return Math.abs(dx) >= Math.abs(dy) ? { p: { x: b.x, y: a.y }, tag: "أفقي" } : { p: { x: a.x, y: b.y }, tag: "عمودي" };
}

/** تمييز الكتابة اليدوية (عربي وأرقام) من خدمة جوجل للكتابة اليدوية؛ وإذا ما في إنترنت بنميّز الأرقام محلياً. */
async function recognizeInk(strokes: { p: Pt[]; t: number[] }[], w: number, h: number): Promise<string> {
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch("https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
      body: JSON.stringify({ options: "enable_pre_space", requests: [{ writing_guide: { writing_area_width: w, writing_area_height: h }, ink: strokes.map((s) => [s.p.map((q) => Math.round(q.x)), s.p.map((q) => Math.round(q.y)), s.t]), language: "ar" }] }),
    });
    clearTimeout(to);
    const j = await res.json();
    const txt: string | undefined = j?.[0] === "SUCCESS" ? j[1]?.[0]?.[1]?.[0] : undefined;
    if (txt) return txt.replace(/[٠-٩]/g, (d) => AR_DIGITS[d]);
  } catch { /* بدون إنترنت */ }
  return recognizeNumber(strokes.map((s) => s.p));
}

/** لوحة الرسم الحر: قلم بيصحّح الخطوط، خطوط بطول بالسنتيمتر زي الأوتوكاد، كتابة بخط اليد بتتحوّل لكتابة واضحة، ومساحة بتتحرك فيها. */
export function DrawingPad({ name, initial }: { name: string; initial?: string | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const ov = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const history = useRef<{ img: ImageData; segs: Seg[] }[]>([]);
  const segs = useRef<Seg[]>([]);
  const [open, setOpen] = useState(!!initial);
  const [shown, setShown] = useState(true); // ✕ بيسكّر اللوحة بس، والرسمة بتضل محفوظة
  const [data, setData] = useState(initial ?? "");
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [mode, setMode] = useState<Mode>("pen");
  const [fix, setFix] = useState(true);
  const [pxm, setPxm] = useState(PXM);
  const [ortho, setOrtho] = useState(true);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [txtAt, setTxtAt] = useState<Pt | null>(null); // مكان خانة النص المفتوحة
  const txtDone = useRef(false);
  const drag = useRef<null | { kind: "free" | "pan"; pts: Pt[]; times: number[]; sx?: number; sy?: number; sl?: number; st?: number }>(null);
  const lineStart = useRef<{ p: Pt; ref: Seg | null } | null>(null);
  const mouse = useRef<Pt>({ x: 0, y: 0 });
  const ink = useRef<{ p: Pt[]; t: number[] }[]>([]);
  const inkSnap = useRef<number>(-1);
  const inkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t0 = useRef(0);

  const ctx = () => cv.current!.getContext("2d")!;
  const octx = () => ov.current!.getContext("2d")!;
  const cm = useCallback((px: number) => Math.round((px / pxm) * 100), [pxm]);

  /** حفظ الرسمة: بنقصها على قد المرسوم (مع هامش) عشان ما تكون صورة كبيرة فاضية. */
  const save = () => {
    const c = cv.current!, { data: px } = ctx().getImageData(0, 0, c.width, c.height);
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
      const i = (y * c.width + x) * 4;
      if (px[i] < 245 || px[i + 1] < 245 || px[i + 2] < 245) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) { setData(""); return; }
    const m = 24; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(c.width, x1 + m); y1 = Math.min(c.height, y1 + m);
    const out = document.createElement("canvas"); out.width = x1 - x0; out.height = y1 - y0;
    out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    setData(out.toDataURL("image/png"));
  };
  const pushHist = () => { history.current.push({ img: ctx().getImageData(0, 0, CW, CH), segs: [...segs.current] }); if (history.current.length > 40) history.current.shift(); };

  useEffect(() => {
    if (!open) return;
    const g = ctx(); g.fillStyle = "#fff"; g.fillRect(0, 0, CW, CH);
    if (initial) {
      const img = new Image();
      img.onload = () => { const k = img.naturalWidth > MAXW ? MAXW / img.naturalWidth : 1; g.drawImage(img, 0, 0, img.naturalWidth * k, img.naturalHeight * k); };
      img.src = initial;
    }
  }, [open, initial]);

  const pos = (e: { clientX: number; clientY: number }): Pt => {
    const r = cv.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * CW, y: ((e.clientY - r.top) / r.height) * CH };
  };
  /** أقرب طرف خط (للبدء منه). */
  const nearEnd = (p: Pt): { p: Pt; ref: Seg } | null => {
    let best: { p: Pt; ref: Seg } | null = null, bd = 14;
    segs.current.forEach((s) => { [s.a, s.b].forEach((q) => { const d = dist(q, p); if (d < bd) { bd = d; best = { p: q, ref: s }; } }); });
    return best;
  };
  const strokeLine = (g: CanvasRenderingContext2D, a: Pt, b: Pt, w = size, col = color) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); };
  /** طول الخط مكتوب بنص الخط نفسه وعلى اتجاهه، عشان ما يتداخل مع تفاصيل خط ثاني. */
  const label = (g: CanvasRenderingContext2D, a: Pt, b: Pt, txt: string, col = color) => {
    const L = dist(a, b); if (L < 10) return;
    let ang = Math.atan2(b.y - a.y, b.x - a.x);
    if (ang > Math.PI / 2 || ang <= -Math.PI / 2) ang += Math.PI; // النص ما بينقلب
    const fs = Math.max(11, Math.min(15, L / 5));
    g.save(); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2); g.rotate(ang);
    g.font = `bold ${fs}px system-ui, sans-serif`;
    const w = Math.min(g.measureText(txt).width, L - 6);
    g.fillStyle = "#fff"; g.fillRect(-w / 2 - 4, -fs / 2 - 2, w + 8, fs + 4);
    g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 0, 1, L - 6);
    g.restore();
  };
  const clearOv = () => { if (ov.current) octx().clearRect(0, 0, CW, CH); };
  const marker = (o: CanvasRenderingContext2D, p: Pt) => { o.strokeStyle = "#2f7d5b"; o.lineWidth = 2; o.strokeRect(p.x - 7, p.y - 7, 14, 14); };

  /** نهاية خط الأوتوكاد: من نقطة البداية باتجاه الماوس، وبطول الرقم المكتوب إذا في. */
  const lineEnd = (): { b: Pt; tag: string } | null => {
    const s = lineStart.current; if (!s) return null;
    const sn = ortho ? orthoDir(s.p, mouse.current, s.ref) : { p: mouse.current, tag: "" };
    let b = sn.p;
    const n = Number(typed);
    if (typed && n > 0) { const L = dist(s.p, b) || 1, want = (n / 100) * pxm; b = { x: s.p.x + ((b.x - s.p.x) / L) * want, y: s.p.y + ((b.y - s.p.y) / L) * want }; }
    return { b, tag: sn.tag };
  };
  const drawPreview = () => {
    clearOv(); if (!ov.current || mode !== "line") return;
    const o = octx();
    const ne = nearEnd(mouse.current); if (ne && !lineStart.current) marker(o, ne.p);
    const s = lineStart.current, e = lineEnd(); if (!s || !e) return;
    o.setLineDash([8, 6]); strokeLine(o, s.p, e.b, Math.max(1, size - 1), "#2f5f8a"); o.setLineDash([]);
    label(o, s.p, e.b, `${typed ? typed : cm(dist(s.p, e.b))} سم${e.tag ? ` · ${e.tag}` : ""}`, "#2f5f8a");
  };
  const commitLine = () => {
    const s = lineStart.current, e = lineEnd(); if (!s || !e || dist(s.p, e.b) < 3) return;
    pushHist(); const g = ctx(); strokeLine(g, s.p, e.b); label(g, s.p, e.b, `${cm(dist(s.p, e.b))} سم`);
    const seg = { a: s.p, b: e.b }; segs.current.push(seg);
    lineStart.current = { p: e.b, ref: seg }; // بيكمل من آخر نقطة زي الأوتوكاد
    setTyped(""); save();
  };
  const endLine = () => { lineStart.current = null; setTyped(""); clearOv(); };

  // كتابة الطول وإنت راسم الخط، و Enter بيثبّته، و Esc بينهي
  useEffect(() => {
    if (!open || mode !== "line") return;
    const onKey = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      if ((a && ["INPUT", "TEXTAREA", "SELECT"].includes(a.tagName)) || a?.isContentEditable) return;
      if (!lineStart.current) return;
      if (/^[0-9.]$/.test(e.key)) { e.preventDefault(); setTyped((t) => (t + e.key).slice(0, 7)); }
      else if (e.key === "Backspace") { e.preventDefault(); setTyped((t) => t.slice(0, -1)); }
      else if (e.key === "Enter") { e.preventDefault(); commitLine(); }
      else if (e.key === "Escape") { e.preventDefault(); endLine(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => { if (open) drawPreview(); });
  useEffect(() => { if (mode !== "line") endLine(); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const finishInk = async () => {
    inkTimer.current = null;
    const strokes = ink.current; ink.current = [];
    if (!strokes.length) return;
    const all = strokes.flatMap((s) => s.p);
    const x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x)), y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y));
    setBusy(true);
    const txt = (await recognizeInk(strokes.map((s) => ({ p: s.p.map((q) => ({ x: q.x - x0 + 20, y: q.y - y0 + 20 })), t: s.t })), x1 - x0 + 40, y1 - y0 + 40)).trim();
    setBusy(false);
    const snapIdx = inkSnap.current; inkSnap.current = -1;
    if (!txt || snapIdx < 0 || !history.current[snapIdx]) return;
    const h = history.current[snapIdx];
    history.current.splice(snapIdx + 1); // تراجع وحدة للكلمة كلها
    const g = ctx(); g.putImageData(h.img, 0, 0);
    const fs = Math.max(16, Math.round((y1 - y0) * 0.9));
    const rtl = /[\u0600-\u06FF]/.test(txt);
    g.font = `bold ${fs}px system-ui, sans-serif`; g.fillStyle = color; g.textBaseline = "bottom";
    g.direction = rtl ? "rtl" : "ltr"; g.textAlign = rtl ? "right" : "left";
    g.fillText(txt, rtl ? x1 : x0, y1 + fs * 0.1);
    g.direction = "ltr";
    save();
  };

  /** تثبيت النص المكتوب بخانة النص على الرسمة. */
  const commitText = (val: string) => {
    const at = txtAt; if (!at || txtDone.current) return;
    txtDone.current = true; setTxtAt(null);
    const t = val.trim(); if (!t) return;
    pushHist(); const g = ctx();
    const fs = size * 5 + 8, rtl = /[\u0600-\u06FF]/.test(t);
    g.font = `bold ${fs}px system-ui, sans-serif`; g.fillStyle = color; g.textBaseline = "top";
    g.direction = rtl ? "rtl" : "ltr"; g.textAlign = rtl ? "right" : "left";
    g.fillText(t, rtl ? at.x + g.measureText(t).width + 4 : at.x + 4, at.y + 2);
    g.direction = "ltr"; save();
  };
  const down = (e: React.PointerEvent) => {
    const p = pos(e); mouse.current = p;
    if (mode === "text" && e.button === 0) { e.preventDefault(); txtDone.current = false; setTxtAt(p); return; }
    if (mode === "pan" || e.button === 1) {
      e.preventDefault();
      drag.current = { kind: "pan", pts: [], times: [], sx: e.clientX, sy: e.clientY, sl: box.current!.scrollLeft, st: box.current!.scrollTop };
      cv.current!.setPointerCapture(e.pointerId); return;
    }
    if (e.button === 2) { endLine(); return; }
    if (mode === "line") {
      if (!lineStart.current) { const ne = nearEnd(p); lineStart.current = ne ? { p: ne.p, ref: ne.ref } : { p, ref: null }; setTyped(""); drawPreview(); }
      else commitLine();
      return;
    }
    if (mode === "write") {
      if (inkTimer.current) clearTimeout(inkTimer.current);
      if (inkSnap.current < 0) { pushHist(); inkSnap.current = history.current.length - 1; t0.current = performance.now(); }
    } else pushHist();
    drag.current = { kind: "free", pts: [p], times: [Math.round(performance.now() - t0.current)] };
    cv.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const p = pos(e); mouse.current = p;
    const d = drag.current;
    if (!d) { if (mode === "line") drawPreview(); return; }
    if (d.kind === "pan") { box.current!.scrollLeft = d.sl! - (e.clientX - d.sx!); box.current!.scrollTop = d.st! - (e.clientY - d.sy!); return; }
    const g = ctx(), last = d.pts[d.pts.length - 1], er = mode === "eraser";
    g.strokeStyle = er ? "#fff" : color; g.lineWidth = er ? size * 6 : size; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(p.x, p.y); g.stroke();
    d.pts.push(p); d.times.push(Math.round(performance.now() - t0.current));
  };
  const up = () => {
    const d = drag.current; drag.current = null;
    if (!d || d.kind === "pan") return;
    if (mode === "write") { ink.current.push({ p: d.pts, t: d.times }); inkTimer.current = setTimeout(finishInk, 1000); return; }
    if (mode === "pen" && fix && straightish(d.pts)) {
      const a = d.pts[0], b = snapDir(a, d.pts[d.pts.length - 1], null, 7).p;
      const h = history.current[history.current.length - 1];
      ctx().putImageData(h.img, 0, 0); strokeLine(ctx(), a, b); segs.current.push({ a, b });
    }
    save();
  };
  const undo = () => { const h = history.current.pop(); if (h) { ctx().putImageData(h.img, 0, 0); segs.current = h.segs; endLine(); save(); } };
  const clear = () => { pushHist(); const g = ctx(); g.fillStyle = "#fff"; g.fillRect(0, 0, CW, CH); segs.current = []; endLine(); setData(""); };
  const closePad = () => { endLine(); setTxtAt(null); setShown(false); };
  const hint = mode === "line" ? "اضغط نقطة البداية (أو طرف خط موجود — بيصير مربع أخضر)، وجّه الماوس (مع «⟂ متعامد» الخط دائماً متعامد) واكتب الطول بالسنتيمتر واكبس Enter، أو اضغط مكان النهاية. Esc أو الزر اليمين للإنهاء."
    : mode === "write" ? "اكتب بخط إيدك (عربي أو أرقام) وبعد ثانية بتتحوّل لكتابة واضحة."
    : mode === "text" ? "اضغط المكان اللي بدك فيه النص واكتب بالكيبورد، و Enter للتثبيت."
    : mode === "pan" ? "اسحب لتتحرك بمساحة الرسم (وبأي أداة: اسحب بعجلة الماوس المكبوسة)."
    : "";

  if (!open) return <button type="button" className="btn sm" onClick={() => setOpen(true)}>✏️ رسم حر</button>;
  const reopen = (
    <span className="fl" style={{ gap: 8 }}>
      <button type="button" className="btn sm" onClick={() => setShown(true)}>✏️ رسم حر{data ? " — فيه رسمة" : ""}</button>
      {data ? <img src={data} alt="الرسمة" style={{ height: 48, border: "1px solid var(--line)", borderRadius: 6, background: "#fff" }} /> : null}
    </span>
  );
  const TOOLS: [Mode, string][] = [["pen", "✏️ قلم"], ["line", "📐 خط بطول"], ["write", "✍️ كتابة"], ["text", "T نص"], ["pan", "✋ تحريك"], ["eraser", "ممحاة"]];
  return (
    <>
    {!shown ? reopen : null}
    <div className="pad" style={shown ? undefined : { display: "none" }}>
      <div className="rt-bar">
        <b style={{ fontSize: 12.5 }}>✏️ رسم حر</b><span className="rt-sep" />
        {TOOLS.map(([m, l]) => <button key={m} type="button" className="rt-b" style={mode === m ? { background: "var(--brs)", fontWeight: 700 } : undefined} onClick={() => setMode(m)}>{l}</button>)}
        <span className="rt-sep" />
        {COLORS.map((c) => <button key={c} type="button" className="rt-c" style={{ background: c, outline: mode !== "eraser" && color === c ? "2px solid var(--br)" : undefined }} onClick={() => { setColor(c); if (mode === "eraser") setMode("pen"); }} />)}
        <select className="rt-s" value={size} onChange={(e) => setSize(Number(e.target.value))}><option value={2}>رفيع</option><option value={3}>عادي</option><option value={6}>عريض</option></select>
        {mode === "pen" ? <label className="rt-b" style={{ display: "inline-flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={fix} onChange={(e) => setFix(e.target.checked)} />تصحيح الخطوط</label> : null}
        {mode === "line" ? <label className="rt-b" style={{ display: "inline-flex", gap: 4, alignItems: "center", ...(ortho ? { background: "var(--okb)", fontWeight: 700 } : {}) }} title="الخط الجديد دائماً متعامد على الخط اللي بلّش من طرفه (أو أفقي/عمودي). شيل الصح لترسم بأي اتجاه."><input type="checkbox" checked={ortho} onChange={(e) => setOrtho(e.target.checked)} />⟂ متعامد</label> : null}
        {mode === "line" ? <label className="rt-b" style={{ display: "inline-flex", gap: 4, alignItems: "center" }} title="مقياس الرسم">1 متر =<input className="num" type="number" min={20} max={3000} value={pxm} onChange={(e) => setPxm(Math.max(20, Number(e.target.value) || PXM))} style={{ width: 60, border: "1px solid var(--line)", borderRadius: 6 }} />نقطة</label> : null}
        <button type="button" className="rt-b" onClick={undo}>↶ تراجع</button>
        <button type="button" className="rt-b" onClick={clear}>مسح الكل</button>
        <button type="button" className="rt-b" onClick={closePad} title="تسكير اللوحة (الرسمة بتضل محفوظة)" style={{ marginInlineStart: "auto", color: "var(--er)", fontWeight: 700 }}>✕</button>
      </div>
      {hint || busy || typed ? (
        <div className="pad-hint">{busy ? "⏳ بحوّل الكتابة…" : hint}{typed ? <b className="num" style={{ marginInlineStart: 10 }}>الطول: {typed} سم ↵</b> : null}</div>
      ) : null}
      <div ref={box} className="pad-box" dir="ltr" onContextMenu={(e) => e.preventDefault()}>
        <div style={{ position: "relative", width: CW, height: CH }}>
          <canvas ref={cv} width={CW} height={CH} className="pad-cv2" style={{ cursor: mode === "pan" ? "grab" : mode === "text" ? "text" : "crosshair" }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => { if (drag.current?.kind === "free") up(); }} />
          <canvas ref={ov} width={CW} height={CH} className="pad-ov" />
          {txtAt ? (
            <input key={`${txtAt.x},${txtAt.y}`} autoFocus className="pad-txt" dir="auto" placeholder="اكتب…"
              style={{ left: txtAt.x, top: txtAt.y, color, fontSize: size * 5 + 8 }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitText(e.currentTarget.value); } else if (e.key === "Escape") { e.preventDefault(); txtDone.current = true; setTxtAt(null); } }}
              onBlur={(e) => commitText(e.currentTarget.value)} />
          ) : null}
        </div>
      </div>
    </div>
    <input type="hidden" name={name} value={data} />
    </>
  );
}
