"use client";

import { useEffect, useRef, useState } from "react";
import { drawGet, drawPut } from "@/app/draw/actions";

const SW = 1600, SH = 1200, LW = SW / 900;
const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#b8893f"];

/** لوحة رسم للآيباد/التابلت: الشريط العلوي ثابت والورقة (مقاس ثابت 4:3) بتاخد أكبر مساحة من الشاشة. باللمس والقلم، وكل خط بينبعت للنظام لحاله. */
export function TabletCanvas({ token }: { token: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hist = useRef<ImageData[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [eraser, setEraser] = useState(false);
  const [state, setState] = useState<"ready" | "saving" | "saved" | "expired">("ready");

  // ورقة الرسم بمقاس ثابت (4:3) مهما لفّيت الجهاز: بس حجم العرض على الشاشة بيتغيّر، والرسمة بالنظام بتضل بنفس المقاس والنسبة.
  const show = () => {
    const c = cv.current, b = box.current;
    if (!c || !b) return;
    const r = b.getBoundingClientRect();
    const k = Math.min(r.width / SW, r.height / SH);
    c.style.width = `${Math.floor(SW * k)}px`; c.style.height = `${Math.floor(SH * k)}px`;
  };
  const blank = () => { const ctx = cv.current!.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, SW, SH); };

  useEffect(() => {
    if (state === "expired") return;
    show();
    window.addEventListener("resize", show);
    window.addEventListener("orientationchange", show);
    return () => { window.removeEventListener("resize", show); window.removeEventListener("orientationchange", show); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state === "expired"]);

  useEffect(() => {
    drawGet(token).then((r) => {
      if (r.at === null) { setState("expired"); return; }
      blank();
      if (r.image) {
        const img = new Image();
        img.onload = () => {
          // رسمة قديمة بمقاس ثاني: بتنحط بنص الورقة بنفس نسبتها
          const k = Math.min(SW / img.naturalWidth, SH / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
          cv.current!.getContext("2d")!.drawImage(img, (SW - w) / 2, (SH - h) / 2, w, h);
        };
        img.src = r.image;
      }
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
  const pos = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * SW, y: ((e.clientY - r.top) / r.height) * SH }; };
  const down = (e: React.PointerEvent) => {
    const ctx = cv.current!.getContext("2d")!;
    hist.current.push(ctx.getImageData(0, 0, SW, SH)); if (hist.current.length > 30) hist.current.shift();
    drawing.current = true; last.current = pos(e); cv.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const ctx = cv.current!.getContext("2d")!, p = pos(e);
    const pr = e.pointerType === "pen" && e.pressure ? 0.5 + e.pressure : 1;
    ctx.strokeStyle = eraser ? "#fff" : color; ctx.lineWidth = (eraser ? size * 6 : size) * pr * LW; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
  };
  const up = () => { if (drawing.current) { drawing.current = false; push(); } };
  const undo = () => { const h = hist.current.pop(); if (h) { cv.current!.getContext("2d")!.putImageData(h, 0, 0); push(); } };
  const clear = () => { if (!confirm("مسح كل الرسمة؟")) return; const ctx = cv.current!.getContext("2d")!; hist.current.push(ctx.getImageData(0, 0, SW, SH)); blank(); push(); };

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
        <canvas ref={cv} width={SW} height={SH} className="tab-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
    </main>
  );
}
