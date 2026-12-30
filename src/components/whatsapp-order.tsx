"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { markFabricsOrdered } from "@/app/(app)/orders/actions";

/** رقم واتساب بالصيغة الدولية: 059/056 = فلسطين (970)، باقي 05 = 972، أو الرقم الدولي زي ما هو. */
export function waNumber(raw: string | null | undefined): string | null {
  let d = (raw ?? "").replace(/[^\d+]/g, "");
  if (!d) return null;
  if (d.startsWith("+")) d = d.slice(1); else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = (/^0(59|56)/.test(d) ? "970" : "972") + d.slice(1);
  return d.length >= 9 ? d : null;
}

export type WaLine = { id: string; code: string | null; fabric: string; qty: string | null };

/** زر واتساب: بيفتح محادثة المورد وفيها رمز المصنع ونوع القماش والكمية، وبيعلّم القماش «انطلب — بالطريق». */
export function WhatsAppOrder({ phone, lines, label = "واتساب", editable, from }: { phone: string | null; lines: WaLine[]; label?: string; editable: boolean; from?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const num = waNumber(phone);
  if (!num) return <span className="sub" title="ضيف رقم واتساب للمورد من صفحة الموردين">📵 ما في واتساب للمورد</span>;
  const text = ["مرحبا، بدنا نطلب قماش:", ...lines.map((l) => `• رمز المصنع ${l.code ?? ""} — ${l.fabric}${l.qty ? ` — الكمية: ${l.qty}` : ""}`), "", `مفروشات عثمان خروشة${from ? ` — واتساب ${from}` : ""}`].join("\n");
  return (
    <button type="button" className="btn sm wa-btn" disabled={pending || !lines.length}
      onClick={() => {
        window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        if (editable) start(async () => { await markFabricsOrdered(lines.map((l) => l.id)); router.refresh(); });
      }}>
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.2-.4.7-1.4a.5.5 0 000-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.1.6a2.7 2.7 0 001.8-1.2 2.2 2.2 0 00.1-1.2c0-.1-.2-.2-.4-.3z" /></svg>
      {pending ? "…" : label}
    </button>
  );
}
