"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setField, setFlag } from "@/app/(app)/orders/actions";
import { FAB_VALUES, VAL_LABEL, YN_VALUES } from "@/lib/meta";

const BG: Record<string, [string, string]> = {
  none: ["#efe6d6", "#6b5a48"], yes: ["#e3f1ea", "#2f7d5b"], no: ["#f6e3e3", "#a33a3a"], less: ["#f8ebd0", "#9a6a15"], exist: ["#e2ecf5", "#2f5f8a"],
};

/** A coloured Excel cell: pick Yes / No / Less / None / Exist from a dropdown, saved immediately. */
export function FlagCell({ id, field, kind, value, editable }: { id: string; field: string; kind: "yn" | "fab"; value: string; editable: boolean }) {
  // القيمة من السيرفر دائماً (عشان الخانات اللي بتتغيّر لحالها تظهر فوراً)، والاختيار المؤقت بس وقت الحفظ
  const router = useRouter();
  const [over, setOver] = useState<string | null>(null);
  const v = over ?? value;
  const [pending, start] = useTransition();
  const [bg, fg] = BG[v] ?? BG.none;
  return (
    <select className="cell" aria-label={field} disabled={!editable || pending} value={v} style={{ background: bg, color: fg, opacity: pending ? 0.6 : 1, appearance: editable ? undefined : "none", textAlign: "center" }}
      onChange={(e) => {
        const nv = e.target.value;
        setOver(nv); e.currentTarget.blur();
        start(async () => { const r = await setFlag(id, field, nv); if (r.error) alert(r.error); router.refresh(); setOver(null); });
      }}>
      {(kind === "yn" ? YN_VALUES : FAB_VALUES).map((x) => <option key={x} value={x}>{VAL_LABEL[x]}</option>)}
    </select>
  );
}

export function UrgentCell({ id, value, editable }: { id: string; value: boolean; editable: boolean }) {
  const router = useRouter();
  const [over, setOver] = useState<boolean | null>(null);
  const v = over ?? value;
  const [pending, start] = useTransition();
  return (
    <button type="button" className="cell" disabled={!editable || pending} style={{ background: v ? "#f6e3e3" : "#efe6d6", color: v ? "#a33a3a" : "#6b5a48" }}
      onClick={() => { const nv = !v; setOver(nv); start(async () => { const r = await setField(id, "urgent", String(nv)); if (r.error) alert(r.error); router.refresh(); setOver(null); }); }}>
      {v ? "مستعجلة" : "—"}
    </button>
  );
}

export function WorkshopCell({ id, value, workshops, editable }: { id: string; value: string | null; workshops: { id: string; name: string }[]; editable: boolean }) {
  const router = useRouter();
  const [over, setOver] = useState<string | null>(null);
  const v = over ?? value ?? "";
  const [pending, start] = useTransition();
  return (
    <select className="cell" disabled={!editable || pending} value={v} style={{ background: v ? "#eae3f5" : "#efe6d6", color: v ? "#5b3f8f" : "#6b5a48", minWidth: 90 }}
      onChange={(e) => { const nv = e.target.value; setOver(nv); e.currentTarget.blur(); start(async () => { const r = await setField(id, "workshop_id", nv); if (r.error) alert(r.error); router.refresh(); setOver(null); }); }}>
      <option value="">—</option>
      {workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
    </select>
  );
}
