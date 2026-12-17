"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import type { FS } from "@/components/forms";

type Action = (prev: FS, fd: FormData) => Promise<FS>;

function Go() {
  const { pending } = useFormStatus();
  return <button className="lg-btn" disabled={pending}>{pending ? <span className="lg-spin" aria-hidden /> : null}{pending ? "لحظة…" : "دخول"}</button>;
}

/** Sign-in form: quick mode for the last account on this device, show/hide password, Caps Lock warning, «تذكرني». */
export function LoginForm({ action, last, forget }: { action: Action; last: { e: string; n: string } | null; forget: () => Promise<void> }) {
  const [state, run] = useActionState(action, {} as FS);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [quick, setQuick] = useState(Boolean(last));
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  const first = last?.n.split(" ")[0] ?? "";
  return (
    <form action={run} className="lg-form" noValidate={false}>
      {quick && last ? (
        <>
          <div className="lg-me">
            <div className="lg-av">{first.slice(0, 1)}</div>
            <div><b>أهلاً {first} 👋</b><small dir="ltr">{last.e}</small></div>
          </div>
          <input type="hidden" name="email" value={last.e} />
        </>
      ) : (
        <label className="lg-fld">
          <span>الإيميل</span>
          <input name="email" type="email" inputMode="email" autoComplete="username" required dir="ltr" placeholder="name@kharousheh.ps" autoFocus={!last} defaultValue={last?.e ?? ""} />
        </label>
      )}
      <label className="lg-fld">
        <span>كلمة السر</span>
        <div className="lg-pw">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required dir="ltr" autoFocus={quick} onKeyDown={onKey} onKeyUp={onKey} />
          <button type="button" className="lg-eye" onClick={() => setShow(!show)} aria-label={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}>{show ? "إخفاء" : "إظهار"}</button>
        </div>
        {caps ? <em className="lg-caps">⇪ الأحرف الكبيرة (Caps Lock) شغّالة</em> : null}
      </label>
      <div className="lg-row">
        <label className="lg-chk"><input type="checkbox" name="remember" defaultChecked /> تذكرني على هالجهاز (أسبوعين)</label>
        <details className="lg-forgot"><summary>نسيت كلمة السر؟</summary><p>احكي مع المدير العام، بيعيّنلك كلمة سر مؤقتة من الإعدادات ← حسابات الدخول، وبتغيّرها أول ما تدخل.</p></details>
      </div>
      {state.error ? <div className="lg-err" role="alert">{state.error}</div> : null}
      <Go />
      {quick && last ? (
        <div className="lg-other">
          <button type="button" className="lg-link" onClick={() => setQuick(false)}>مش أنت؟ ادخل بحساب ثاني</button>
          <button type="button" className="lg-link mu" onClick={() => forget()}>انسَ هالحساب</button>
        </div>
      ) : null}
    </form>
  );
}
