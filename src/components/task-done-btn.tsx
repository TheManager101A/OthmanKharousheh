"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setTaskDone } from "@/app/(app)/production/actions";

/** زر آخر اليوم: خلصت المهمة = جاهزة خشب/قماش، أو تراجع. */
export function TaskDoneBtn({ id, kind, done, editable }: { id: string; kind: "carp" | "cut"; done: boolean; editable: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  if (!editable) return null;
  return (
    <>
      <button type="button" className={`bk-btn${done ? "" : " on"}`} disabled={pending}
        onClick={() => start(async () => { setErr(""); const r = await setTaskDone(id, kind, !done); if (r.error) setErr(r.error); router.refresh(); })}>
        {pending ? "…" : done ? "↺ تراجع" : kind === "carp" ? "✓ جاهزة خشب" : "✓ جاهزة قماش"}
      </button>
      {err ? <div className="sub" style={{ color: "var(--er)" }}>{err}</div> : null}
    </>
  );
}
