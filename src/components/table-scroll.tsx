"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * كل الجداول العريضة بالنظام: النزول بالصفحة نفسها، والتحريك يمين/يسار من شريط ثابت تحت الشاشة
 * طول ما الجدول ظاهر (زي سجل الطلبيات). أول عمود (رقم الطلبية / الشيك…) بيضل ظاهر.
 */
export function TableScroll() {
  const path = usePathname();
  const bar = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const active = useRef<HTMLElement | null>(null);
  useEffect(() => {
    let lock = false;
    const pickActive = () => {
      const vh = window.innerHeight;
      const list = Array.from(document.querySelectorAll<HTMLElement>(".tw, .hs-box")).filter((el) => !el.closest(".hs-box") || el.classList.contains("hs-box"));
      const el = list.find((t) => {
        if (t.classList.contains("hs-box")) return false; // سجل الطلبيات إله شريطه
        if (t.scrollWidth <= t.clientWidth + 2) return false;
        const r = t.getBoundingClientRect();
        return r.top < vh - 40 && r.bottom > vh; // الجدول ظاهر وآخره تحت الشاشة
      }) ?? null;
      if (el !== active.current) {
        active.current?.removeEventListener("scroll", fromTable);
        active.current = el;
        el?.addEventListener("scroll", fromTable);
      }
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      setBox({ left: r.left, width: r.width });
      requestAnimationFrame(() => {
        if (inner.current) inner.current.style.width = `${el.scrollWidth}px`;
        if (bar.current) { lock = true; bar.current.scrollLeft = el.scrollLeft; }
      });
    };
    function fromTable() { if (lock) { lock = false; return; } if (bar.current && active.current) { lock = true; bar.current.scrollLeft = active.current.scrollLeft; } }
    const fromBar = () => { if (lock) { lock = false; return; } if (bar.current && active.current) { lock = true; active.current.scrollLeft = bar.current.scrollLeft; } };
    const b = bar.current;
    b?.addEventListener("scroll", fromBar);
    let raf = 0;
    const tick = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(pickActive); };
    window.addEventListener("scroll", tick, true);
    window.addEventListener("resize", tick);
    const t = setInterval(tick, 1500);
    tick();
    return () => { window.removeEventListener("scroll", tick, true); window.removeEventListener("resize", tick); clearInterval(t); b?.removeEventListener("scroll", fromBar); active.current?.removeEventListener("scroll", fromTable); cancelAnimationFrame(raf); };
  }, [path]);
  return (
    <div ref={bar} className="ts-bar noprint" style={box ? { left: box.left, width: box.width } : { display: "none" }} aria-hidden="true">
      <div ref={inner} style={{ height: 1 }} />
    </div>
  );
}
