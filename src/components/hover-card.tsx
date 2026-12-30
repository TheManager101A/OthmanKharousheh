"use client";

import { useRef, useState, type ReactNode } from "react";

/** بيعرض بطاقة تفاصيل بمكان ثابت على الشاشة لما تحط المؤشر (ما بتنقص جوّا الجداول اللي بتتحرك). */
export function HoverCard({ children, card, wide, big }: { children: ReactNode; card: ReactNode; wide?: boolean; big?: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (e: React.MouseEvent<HTMLSpanElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const up = r.bottom > window.innerHeight * 0.6;
    const half = (wide ? 440 : big ? 420 : 360) / 2 + 12;
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setPos({ x: Math.min(Math.max(r.left + r.width / 2, half), window.innerWidth - half), y: up ? r.top - 6 : r.bottom + 6, up }), 250);
  };
  const hide = () => { if (t.current) clearTimeout(t.current); setPos(null); };
  return (
    <span className="hc-anchor" onMouseEnter={show} onMouseLeave={hide}>
      {children}
      {pos ? (
        <span className={`hc-card${wide ? " wide" : ""}${big ? " big" : ""}`} style={{ left: pos.x, top: pos.y, transform: `translate(-50%, ${pos.up ? "-100%" : "0"})` }} role="tooltip">{card}</span>
      ) : null}
    </span>
  );
}
