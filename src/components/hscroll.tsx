"use client";

import { useEffect, useRef, useState } from "react";

/**
 * جدول عريض بيتحرك يمين/يسار جوّاته، بس النزول والطلوع بيكون بالصفحة نفسها.
 * شريط التحريك الأفقي بيضل ظاهر تحت الشاشة طول ما الجدول ظاهر.
 */
export function HScroll({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const b = box.current, s = bar.current;
    if (!b || !s) return;
    const size = () => { setW(b.scrollWidth); setShow(b.scrollWidth > b.clientWidth + 2); };
    let lock = false;
    const fromBox = () => { if (lock) { lock = false; return; } lock = true; s.scrollLeft = b.scrollLeft; };
    const fromBar = () => { if (lock) { lock = false; return; } lock = true; b.scrollLeft = s.scrollLeft; };
    size();
    const ro = new ResizeObserver(size); ro.observe(b); if (b.firstElementChild) ro.observe(b.firstElementChild);
    b.addEventListener("scroll", fromBox); s.addEventListener("scroll", fromBar);
    return () => { ro.disconnect(); b.removeEventListener("scroll", fromBox); s.removeEventListener("scroll", fromBar); };
  }, []);
  return (
    <>
      <div ref={box} className={`hs-box ${className}`}>{children}</div>
      <div ref={bar} className="hs-bar" style={{ display: show ? "block" : "none" }} aria-hidden="true"><div style={{ width: w, height: 1 }} /></div>
    </>
  );
}
