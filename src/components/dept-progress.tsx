"use client";

import { useState, useTransition } from "react";
import { setDept } from "@/app/(app)/orders/actions";

/** Progress of one department on one order: −10 / +10 / done, saved immediately. Finishing departments flips the Excel ready columns. */
export function DeptProgress({ orderId, dept, value, editable }: { orderId: string; dept: string; value: number; editable: boolean }) {
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  const save = (n: number) => {
    const nv = Math.max(0, Math.min(100, n)), prev = v;
    setV(nv);
    start(async () => { const r = await setDept(orderId, dept, nv); if (r.error) { setV(prev); alert(r.error); } });
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, opacity: pending ? 0.6 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, height: 8, borderRadius: 5, background: "#efe6d6", overflow: "hidden" }}>
          <i style={{ display: "block", height: "100%", width: `${v}%`, background: v >= 100 ? "var(--ok)" : "var(--br)", borderRadius: 5, transition: ".3s" }} />
        </div>
        <b className="num" style={{ fontSize: 12, minWidth: 34 }}>{v}%</b>
      </div>
      {editable ? (
        <div className="acts">
          <button type="button" className="btn sm" disabled={pending || v <= 0} onClick={() => save(v - 10)}>−10</button>
          <button type="button" className="btn sm" disabled={pending || v >= 100} onClick={() => save(v + 10)}>+10</button>
          <button type="button" className="btn sm pri" disabled={pending || v >= 100} onClick={() => save(100)}>✓ اكتمل</button>
        </div>
      ) : null}
    </div>
  );
}
