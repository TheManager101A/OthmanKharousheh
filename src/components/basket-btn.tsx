"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toggleBasket } from "@/app/(app)/orders/actions";

/** زر بنفس سطر الطلبية: إرسال لسلة النجار/القصيص (= جاهزة خشب/قماش) أو شيلها من السلة (= مش جاهزة). */
export function BasketBtn({ id, kind, sent, printed, ready, blocked, editable }: { id: string; kind: "carp" | "cut"; sent: boolean; printed: boolean; ready?: boolean; blocked?: boolean; editable: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const who = kind === "carp" ? "النجار" : "القصيص";
  const label = !sent ? `＋ أرسل لسلة ${who}` : ready ? "✓ جاهزة" : kind === "carp" ? `🪚 بالنجارة${printed ? " · انطبعت" : ""}` : `✂️ بالقص${printed ? " · انطبعت" : ""}`;
  if (blocked) return <span className="bk-btn" style={{ cursor: "default" }} title="بعد ما يوصل القماش ويتسجّل استلامه بطلبيات القماش، بتقدر تبعتها لسلة القصيص">⏳ بانتظار القماش</span>;
  const go = () => {
    if (!editable) return;
    if (sent && !confirm(`شيل الطلبية من سلة ${who}؟ رح ترجع «مش جاهزة ${kind === "carp" ? "خشب" : "قماش"}».`)) return;
    setErr("");
    start(async () => { const r = await toggleBasket([id], kind, !sent); if (r.error) setErr(r.error); router.refresh(); });
  };
  return (
    <>
      <button type="button" className={`bk-btn${sent ? (ready ? " on" : " pr") : ""}`} disabled={!editable || pending} onClick={go}
        title={sent ? `اضغط لشيلها من سلة ${who}` : `بتدخل ${kind === "carp" ? "نجارة" : "قص"}: بتنزل بسلة طباعة ${who} وبمهامه اليومية${kind === "cut" ? " (بس إذا القماش واصل)" : ""}`}>
        {pending ? "…" : label}
      </button>
      {err ? <div className="sub" style={{ color: "var(--er)" }}>{err}</div> : null}
    </>
  );
}
