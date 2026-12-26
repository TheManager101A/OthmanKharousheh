"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { drawGet, drawNew } from "@/app/draw/actions";

const W0 = 900, H0 = 360, MAXW = 1600;
const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#b8893f"];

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
  const [eraser, setEraser] = useState(false);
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
  const down = (e: React.PointerEvent) => {
    const ctx = cv.current!.getContext("2d")!;
    history.current.push(ctx.getImageData(0, 0, dimRef.current.w, dimRef.current.h));
    if (history.current.length > 30) history.current.shift();
    drawing.current = true; last.current = pos(e);
    cv.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const ctx = cv.current!.getContext("2d")!, p = pos(e);
    ctx.strokeStyle = eraser ? "#fff" : color; ctx.lineWidth = eraser ? size * 6 : size; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
  };
  const up = () => { if (drawing.current) { drawing.current = false; save(); } };
  const undo = () => { const h = history.current.pop(); if (h) { cv.current!.getContext("2d")!.putImageData(h, 0, 0); save(); } };
  const clear = () => { const ctx = cv.current!.getContext("2d")!; history.current.push(ctx.getImageData(0, 0, dimRef.current.w, dimRef.current.h)); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, dimRef.current.w, dimRef.current.h); setData(""); };

  if (!open) return <button type="button" className="btn sm" onClick={() => setOpen(true)}>✏️ رسم حر</button>;
  return (
    <div className="pad">
      <div className="rt-bar">
        <b style={{ fontSize: 12.5 }}>✏️ رسم حر</b><span className="rt-sep" />
        {COLORS.map((c) => <button key={c} type="button" className="rt-c" style={{ background: c, outline: !eraser && color === c ? "2px solid var(--br)" : undefined }} onClick={() => { setColor(c); setEraser(false); }} />)}
        <select className="rt-s" value={size} onChange={(e) => setSize(Number(e.target.value))}><option value={2}>رفيع</option><option value={3}>عادي</option><option value={6}>عريض</option></select>
        <button type="button" className="rt-b" style={eraser ? { background: "var(--brs)" } : undefined} onClick={() => setEraser(!eraser)}>ممحاة</button>
        <button type="button" className="rt-b" onClick={undo}>↶ تراجع</button>
        <button type="button" className="rt-b" onClick={clear}>مسح الكل</button>
        <button type="button" className="rt-b" onClick={startTablet}>📱 ارسم من الجهاز اللوحي</button>
        <button type="button" className="rt-b" onClick={closePad} title="إغلاق مربع الرسم" style={{ marginInlineStart: "auto", color: "var(--er)", fontWeight: 700 }}>✕</button>
      </div>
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
      <canvas ref={cv} width={dim.w} height={dim.h} className="pad-cv" style={{ touchAction: "none", aspectRatio: `${dim.w} / ${dim.h}`, width: `min(100%, calc(70vh * ${dim.w / dim.h}))`, margin: "0 auto" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
      <input type="hidden" name={name} value={data} />
    </div>
  );
}
