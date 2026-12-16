"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type FS = { error?: string; ok?: string; reset?: number };
type Action = (prev: FS, fd: FormData) => Promise<FS>;

export function Submit({ children, className = "btn pri" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{pending ? "جارٍ الحفظ…" : children}</button>;
}

/** Form bound to a server action with inline success / error feedback. Clears itself after success when resetOnOk. */
export function ActionForm({ action, children, className, resetOnOk, style }: { action: Action; children: React.ReactNode; className?: string; resetOnOk?: boolean; style?: React.CSSProperties }) {
  const [state, run] = useActionState(action, {} as FS);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={run} className={className} style={{ display: "flex", flexDirection: "column", gap: 12, ...style }}>
      {children}
      {state.error ? <div className="msg-er">{state.error}</div> : null}
      {state.ok ? <div className="msg-ok">{state.ok}</div> : null}
    </form>
  );
}

/** Button that asks for confirmation before submitting its form. */
export function ConfirmButton({ children, message, className = "btn sm dng" }: { children: React.ReactNode; message: string; className?: string }) {
  return (
    <button className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>{children}</button>
  );
}

/** Select that submits its form as soon as the value changes. */
export function AutoSelect({ name, defaultValue, children, className = "sel" }: { name: string; defaultValue?: string; children: React.ReactNode; className?: string }) {
  return <select name={name} defaultValue={defaultValue} className={className} onChange={(e) => e.currentTarget.form?.requestSubmit()}>{children}</select>;
}

export function PrintButton({ label = "🖨 طباعة" }: { label?: string }) {
  return <button type="button" className="btn pri" onClick={() => window.print()}>{label}</button>;
}
