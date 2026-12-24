"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { moveStage } from "@/app/(app)/orders/actions";
import { STAGES as ALL_STAGES } from "@/lib/meta";
const STAGES = ALL_STAGES.filter((s) => s.key !== "hold" && s.key !== "pending");

/** Move one order to another stage; the Excel status columns are updated to match. */
export function StageMover({ id, stage }: { id: string; stage: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const i = STAGES.findIndex((s) => s.key === stage);
  const go = (k: string) => start(async () => { const r = await moveStage([id], k); if (r.error) alert(r.error); router.refresh(); });
  return (
    <div className="fl" style={{ opacity: pending ? 0.5 : 1 }}>
      <button type="button" className="btn sm" disabled={pending || i <= 0} onClick={() => go(STAGES[i - 1].key)} title="المرحلة السابقة">→</button>
      <select className="sel" style={{ height: 30, flex: 1 }} value={stage} disabled={pending} onChange={(e) => go(e.target.value)}>
        {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
      <button type="button" className="btn sm pri" disabled={pending || i >= STAGES.length - 2} onClick={() => go(STAGES[i + 1].key)} title="المرحلة التالية">←</button>
    </div>
  );
}
