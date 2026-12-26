"use client";

import { useEffect, useRef, useState } from "react";
import { drawGet, drawPut } from "@/app/draw/actions";

const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#b8893f"];

/** لوحة رسم كاملة الشاشة للآيباد/التابلت: الشريط العلوي ثابت واللوحة على قد شاشة الجهاز. باللمس والقلم، وكل خط بينبعت للنظام لحاله. */
export function TabletCanvas({ token }: { token: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const dim = useRef({ w: 900, h: 360 });
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hist = useRef<ImageData[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [eraser, setEraser] = useState(false);
  const [state, setState] = useState<"ready" | "saving" | "saved" | "expired">("ready");

  // حجم اللوحة = المساحة الفاضية تحت الشريط. لما يتغيّر (تدوير الجهاز) بنعيد رسم المحتوى بنفس النسبة.
  const fit = (src?: CanvasImageSource & { width: number; height: number }) => {
    const c = cv.current, b = box.current;
    if (!c || !b) return;
    const r = b.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(200, Math.round(r.width * scale)), h = Math.max(200, Math.round(r.height * scale));
    let keep: HTMLCanvasElement | null = null;
    if (!src && c.width && dim.current.w) { keep = document.createElement("canvas"); keep.width = c.width; keep.height = c.height; keep.getContext("2d")!.drawImage(c, 0, 0); }
    c.width = w; c.height = h; dim.current = { w, h };
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    const img = src ?? keep;
    if (img && img.width && img.height) {
      const k = Math.min(w / img.width, h / img.height);
      ctx.drawImage(img, 0, 0, img.width * k, img.height * k);
    }
    hist.current = [];
  };

  useEffect(() => {
    if (state === "expired") return;
    fit();
    let t: ReturnType<typeof setTimeout>;
    const onResize = () => { clearTimeout(t); t = setTimeout(() => fit(), 150); };
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state === "expired"]);

  useEffect(() => {
    drawGet(token).then((r) => {
      if (r.at === null) { setState("expired"); return; }
      if (r.image) { const img = new Image(); img.onload = () => fit(img); img.src = r.image; }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // الصفحة ما بتتحرك ولا بتعمل سكرول وانت بترسم
  useEffect(() => {
    const h = document.documentElement, bd = document.body;
    const prev = [h.style.overflow, bd.style.overflow, bd.style.overscrollBehavior];
    h.style.overflow = "hidden"; bd.style.overflow = "hidden"; bd.style.overscrollBehavior = "none";
    return () => { h.style.overflow = prev[0]; bd.style.overflow = prev[1]; bd.style.overscrollBehavior = prev[2]; };
  }, []);

  const push = async () => {
    setState("saving");
    const ok = await drawPut(token, cv.current!.toDataURL("image/png"));
    setState(ok ? "saved" : "expired");
  };
  const pos = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * dim.current.w, y: ((e.clientY - r.top) / r.height) * dim.current.h }; };
  const down = (e: React.PointerEvent) => {
    const ctx = cv.current!.getContext("2d")!;
    hist.current.push(ctx.getImageData(0, 0, dim.current.w, dim.current.h)); if (hist.current.length > 30) hist.current.shift();
    drawing.current = true; last.current = pos(e); cv.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const ctx = cv.current!.getContext("2d")!, p = pos(e);
    const pr = e.pointerType === "pen" && e.pressure ? 0.5 + e.pressure : 1;
    ctx.strokeStyle = eraser ? "#fff" : color; ctx.lineWidth = (eraser ? size * 6 : size) * pr * (dim.current.w / 900 > 1 ? Math.min(dim.current.w / 900, 2) : 1); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
  };
  const up = () => { if (drawing.current) { drawing.current = false; push(); } };
  const undo = () => { const h = hist.current.pop(); if (h) { cv.current!.getContext("2d")!.putImageData(h, 0, 0); push(); } };
  const clear = () => { if (!confirm("مسح كل الرسمة؟")) return; const ctx = cv.current!.getContext("2d")!, { w, h } = dim.current; hist.current.push(ctx.getImageData(0, 0, w, h)); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); push(); };

  if (state === "expired") return <main className="tab-wrap"><div className="card" style={{ maxWidth: 460, margin: "20vh auto", textAlign: "center" }}><h2>انتهت جلسة الرسم</h2><p className="sub">ارجع للنظام واكبس «ارسم من الجهاز اللوحي» من جديد.</p></div></main>;
  return (
    <main className="tab-wrap tab-full">
      <div className="tab-bar">
        <b>✏️ الرسم لطلبية خروشة</b>
        <span className="rt-sep" />
        {COLORS.map((c) => <button key={c} type="button" className="rt-c tab-c" style={{ background: c, outline: !eraser && color === c ? "3px solid var(--br)" : undefined }} onClick={() => { setColor(c); setEraser(false); }} />)}
        <select className="rt-s" value={size} onChange={(e) => setSize(Number(e.target.value))}><option value={2}>رفيع</option><option value={3}>عادي</option><option value={6}>عريض</option></select>
        <button type="button" className="btn sm" style={eraser ? { background: "var(--brs)" } : undefined} onClick={() => setEraser(!eraser)}>ممحاة</button>
        <button type="button" className="btn sm" onClick={undo}>↶ تراجع</button>
        <button type="button" className="btn sm dng" onClick={clear}>مسح الكل</button>
        <span className="sub" style={{ marginInlineStart: "auto" }}>{state === "saving" ? "بيبعت…" : state === "saved" ? "✓ وصلت الرسمة للنظام" : "ارسم بإصبعك أو بالقلم"}</span>
      </div>
      <div ref={box} className="tab-area">
        <canvas ref={cv} className="tab-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
    </main>
  );
}
