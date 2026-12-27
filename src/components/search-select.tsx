"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type SOpt = { id: string; label: string; sub?: string };

/**
 * قائمة اختيار فيها بحث: بتكتب جزء من الاسم أو الرقم وبتطلعلك النتائج — بدل ما تدوّر بين مئات الحسابات.
 * القيمة المختارة بتنبعت باسم الحقل (name). لما تتغيّر بتطلق حدث change (عشان الفلاتر تتحدّث لحالها).
 */
export function SearchSelect({ name, options, defaultValue = "", value, onChange, placeholder = "اكتب للبحث…", required, emptyLabel, style }: {
  name?: string; options: SOpt[]; defaultValue?: string; value?: string; onChange?: (id: string) => void; placeholder?: string; required?: boolean; emptyLabel?: string; style?: React.CSSProperties;
}) {
  const [inner, setInner] = useState(defaultValue);
  const cur = value ?? inner;
  const sel = options.find((o) => o.id === cur);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const hidden = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const words = t.split(/\s+/).filter(Boolean);
    const out = !words.length ? options : options.filter((o) => { const s = `${o.label} ${o.sub ?? ""}`.toLowerCase(); return words.every((w) => s.includes(w)); });
    return out.slice(0, 80);
  }, [q, options]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const pick = (id: string) => {
    setInner(id); onChange?.(id); setOpen(false); setQ("");
    requestAnimationFrame(() => hidden.current?.dispatchEvent(new Event("change", { bubbles: true })));
  };
  return (
    <div className="ss" ref={box} style={style}>
      {name ? <input ref={hidden} type="hidden" name={name} value={cur} /> : null}
      <input
        className="inp ss-in" value={open ? q : sel ? sel.label : ""} placeholder={sel ? sel.label : emptyLabel ?? placeholder} required={required && !cur}
        onFocus={() => { setOpen(true); setQ(""); setHi(0); }} onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, list.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          else if (e.key === "Enter") { if (open && list[hi]) { e.preventDefault(); pick(list[hi].id); } }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      {cur && !required ? <button type="button" className="ss-x" onClick={() => pick("")} aria-label="مسح">✕</button> : null}
      {open ? (
        <div className="ss-list" role="listbox">
          {emptyLabel && !required ? <button type="button" className="ss-o" onMouseDown={(e) => { e.preventDefault(); pick(""); }}>{emptyLabel}</button> : null}
          {list.length === 0 ? <div className="ss-none">ما في نتائج</div> : list.map((o, i) => (
            <button type="button" key={o.id} className={`ss-o${i === hi ? " hi" : ""}${o.id === cur ? " on" : ""}`} onMouseDown={(e) => { e.preventDefault(); pick(o.id); }} onMouseEnter={() => setHi(i)}>
              <span>{o.label}</span>{o.sub ? <small>{o.sub}</small> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
