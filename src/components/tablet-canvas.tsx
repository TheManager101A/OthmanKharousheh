"use client";

import { useEffect, useRef, useState } from "react";
import { drawGet, drawPut } from "@/app/draw/actions";

const W = 900, H = 360;
const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#b8893f"];

/** لوحة رسم كاملة الشاشة للآيباد/التابلت: باللمس والقلم، وكل خط بينبعت للنظام لحاله. */
export function TabletCanvas({ token }: { token: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hist = useRef<ImageData[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [eraser, setEraser] = useState(false);
  const [state, setState] = useState<"ready" | "saving" | "saved" | "expired">("ready");

  useEffect(() => {
    const ctx = cv.current!.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    drawGet(token).then((r) => {
      if (r.at === null) { setState("expired"); return; }
      if (r.image) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, W, H); img.src = r.image; }
    });
  }, [token]);

  const push = async () => {
    setState("saving");
    const ok = await drawPut(token, cv.current!.toDataURL("image/png"));
    setState(ok ? "saved" : "expired");
  };
  const pos = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  const down = (e: React.PointerEvent) => {
    const ctx = cv.current!.getContext("2d")!;
    hist.current.push(ctx.getImageData(0, 0, W, H)); if (hist.current.length > 30) hist.current.shift();
    drawing.current = true; last.current = pos(e); cv.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const ctx = cv.current!.getContext("2d")!, p = pos(e);
    const pr = e.pointerType === "pen" && e.pressure ? 0.5 + e.pressure : 1;
    ctx.strokeStyle = eraser ? "#fff" : color; ctx.lineWidth = (eraser ? size * 6 : size) * pr; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
  };
  const up = () => { if (drawing.current) { drawing.current = false; push(); } };
  const undo = () => { const h = hist.current.pop(); if (h) { cv.current!.getContext("2d")!.putImageData(h, 0, 0); push(); } };
  const clear = () => { if (!confirm("مسح كل الرسمة؟")) return; const ctx = cv.current!.getContext("2d")!; hist.current.push(ctx.getImageData(0, 0, W, H)); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); push(); };

  if (state === "expired") return <main className="tab-wrap"><div className="card" style={{ maxWidth: 460, margin: "20vh auto", textAlign: "center" }}><h2>انتهت جلسة الرسم</h2><p className="sub">ارجع للنظام واكبس «ارسم من الجهاز اللوحي» من جديد.</p></div></main>;
  return (
    <main className="tab-wrap">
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
      <canvas ref={cv} width={W} height={H} className="tab-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </main>
  );
}
