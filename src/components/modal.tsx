"use client";

import { useEffect, useState } from "react";

/** Button that opens a centred panel; clicking outside it (or Esc, or ✕) closes it. */
export function ModalButton({ label, title, children, className = "btn sm" }: { label: React.ReactNode; title: string; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
      {open ? (
        <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
            <div className="rowb modal-head"><h2>{title}</h2><button type="button" className="btn sm" onClick={() => setOpen(false)} aria-label="إغلاق">✕</button></div>
            {children}
          </div>
        </div>
      ) : null}
    </>
  );
}
