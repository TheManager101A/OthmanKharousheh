"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toggleBasket } from "@/app/(app)/orders/actions";

/** زر بنفس سطر الطلبية: إرسال لسلة النجار/القصيص (= جاهزة خشب/قماش) أو شيلها من السلة (= مش جاهزة). */
export function BasketBtn({ id, kind, sent, printed, editable }: { id: string; kind: "carp" | "cut"; sent: boolean; printed: boolean; editable: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const who = kind === "carp" ? "النجار" : "القصيص";
  const label = !sent ? `＋ أرسل لسلة ${who}` : printed ? "✓ انطبعت" : "✓ بالسلة";
  const go = () => {
    if (!editable) return;
    if (sent && !confirm(`شيل الطلبية من سلة ${who}؟ رح ترجع «مش جاهزة ${kind === "carp" ? "خشب" : "قماش"}».`)) return;
    setErr("");
    start(async () => { const r = await toggleBasket([id], kind, !sent); if (r.error) setErr(r.error); router.refresh(); });
  };
  return (
    <>
      <button type="button" className={`bk-btn${sent ? (printed ? " pr" : " on") : ""}`} disabled={!editable || pending} onClick={go}
        title={sent ? `اضغط لشيلها من سلة ${who}` : `بتنبعت لسلة طباعة ${who} وبتصير جاهزة ${kind === "carp" ? "خشب" : "قماش"}`}>
        {pending ? "…" : label}
      </button>
      {err ? <div className="sub" style={{ color: "var(--er)" }}>{err}</div> : null}
    </>
  );
}
