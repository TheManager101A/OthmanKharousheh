"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useTransition } from "react";
import { useFormStatus } from "react-dom";

export type FS = { error?: string; ok?: string; reset?: number; field?: string };
type Action = (prev: FS, fd: FormData) => Promise<FS>;

const Pending = createContext(false);
/** لنماذج بتدير الإرسال بنفسها: بيخلّي زر Submit يعرف إنه في حفظ شغّال. */
export const PendingProvider = Pending.Provider;

export function Submit({ children, className = "btn pri" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  const busy = useContext(Pending) || pending;
  return <button className={className} disabled={busy}>{busy ? "جارٍ الحفظ…" : children}</button>;
}

type El = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** رسالة عربية واضحة لكل حقل غلط، بالصيغة المطلوبة. */
function fieldMsg(el: El): string {
  const v = el.validity;
  const custom = el.dataset.msg;
  if (v.valueMissing) return el instanceof HTMLSelectElement ? "اختار قيمة" : (el as HTMLInputElement).type === "checkbox" ? "لازم تأشّر هون" : "هاد الحقل مطلوب";
  if (custom) return custom;
  const i = el as HTMLInputElement;
  if (v.typeMismatch) return i.type === "email" ? "اكتب إيميل صحيح، مثال: name@kharousheh.ps" : i.type === "url" ? "اكتب رابط صحيح يبدأ بـ https://" : "الصيغة غير صحيحة";
  if (v.badInput) return i.type === "number" ? "اكتب رقم بس" : "القيمة غير صحيحة";
  if (v.tooShort) return `لازم ${i.minLength} أحرف على الأقل (هلأ ${i.value.length})`;
  if (v.tooLong) return `أكثر إشي ${i.maxLength} حرف`;
  if (v.rangeUnderflow) return i.type === "date" ? `التاريخ لازم يكون من ${i.min} أو بعده` : `أقل قيمة مسموحة ${i.min}`;
  if (v.rangeOverflow) return i.type === "date" ? `التاريخ لازم يكون لحد ${i.max}` : `أكبر قيمة مسموحة ${i.max}`;
  if (v.stepMismatch) return i.step && Number(i.step) < 1 ? `الرقم لازم يكون بخطوات ${i.step}` : "اكتب رقم صحيح بدون كسور";
  if (v.patternMismatch) return i.title || "الصيغة غير صحيحة";
  return el.validationMessage || "القيمة غير صحيحة";
}

function markField(el: Element, msg: string) {
  const box = el.closest(".fld") ?? el.parentElement;
  el.classList.add("is-err");
  el.setAttribute("aria-invalid", "true");
  box?.setAttribute("data-err", msg);
}
function clearField(el: Element) {
  el.classList.remove("is-err");
  el.removeAttribute("aria-invalid");
  (el.closest(".fld") ?? el.parentElement)?.removeAttribute("data-err");
}

/**
 * Form bound to a server action. A failed submit keeps everything typed (no reset), and the wrong field
 * gets a message under it saying what is expected. Clears itself after success only when resetOnOk.
 */
export function ActionForm({ action, children, className, resetOnOk, style }: { action: Action; children: React.ReactNode; className?: string; resetOnOk?: boolean; style?: React.CSSProperties }) {
  const [state, run, pending] = useActionState(action, {} as FS);
  const [, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  // خطأ من السيرفر على حقل معيّن
  useEffect(() => {
    const f = ref.current;
    if (!f || !state.field || !state.error) return;
    const el = f.querySelector(`[name="${CSS.escape(state.field)}"]`);
    if (el) { markField(el, state.error); (el as HTMLElement).focus(); el.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }, [state]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    let first: El | null = null;
    for (const el of Array.from(f.elements) as El[]) {
      if (!("validity" in el) || el.disabled || (el as HTMLInputElement).type === "hidden") continue;
      clearField(el);
      if (!el.checkValidity()) { markField(el, fieldMsg(el)); first ??= el; }
    }
    if (first) { first.focus(); first.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    const fd = new FormData(f, (e.nativeEvent as SubmitEvent).submitter ?? undefined);
    start(() => run(fd));
  };
  const onInput = (e: React.FormEvent<HTMLFormElement>) => { const t = e.target as Element; if (t.classList?.contains("is-err")) clearField(t); };
  return (
    <Pending.Provider value={pending}>
      <form ref={ref} noValidate onSubmit={onSubmit} onInput={onInput} onChange={onInput} className={className} style={{ display: "flex", flexDirection: "column", gap: 12, ...style }}>
        {children}
        {state.error ? <div className="msg-er">{state.field ? "⚠ " : ""}{state.error}</div> : null}
        {state.ok ? <div className="msg-ok">{state.ok}</div> : null}
      </form>
    </Pending.Provider>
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
