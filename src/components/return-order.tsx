"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { returnOrder } from "@/app/(app)/delivery/actions";

const REASONS: [string, string, string][] = [["not_received", "الزبون ما استلمها", "inside"], ["defect", "عيب مصنعي", "factory"], ["other", "سبب آخر", "inside"]];
const DESTS: [string, string][] = [["inside", "🏬 ترجع لمخزن الداخل"], ["factory", "🏭 ترجع للمنجرة (تصليح)"], ["redeliver", "🚚 جاهزة لنقلة توصيل جديدة"]];

/** زر إرجاع طلبية من نقلة التوصيل: السبب والتفاصيل ووين ترجع. */
export function ReturnOrder({ orderId, shipId, label }: { orderId: string; shipId: string; label: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("not_received");
  const [dest, setDest] = useState("inside");
  const [details, setDetails] = useState("");
  const [why, setWhy] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  if (!open) return <button type="button" className="btn sm" style={{ color: "var(--er)" }} onClick={() => setOpen(true)}>↩ إرجاع</button>;
  return (
    <div className="modal-bg" onClick={() => !pending && setOpen(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="إرجاع طلبية">
        <h3 style={{ margin: 0 }}>↩ إرجاع الطلبية {label}</h3>
        <label className="fld">سبب الإرجاع
          <select className="sel" value={reason} onChange={(e) => { setReason(e.target.value); setDest(REASONS.find((r) => r[0] === e.target.value)![2]); }}>
            {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {reason === "other" ? <label className="fld">شو السبب؟ *<input className="inp" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="اكتب سبب الإرجاع" autoFocus /></label> : null}
        <label className="fld">وين ترجع؟
          <select className="sel" value={dest} onChange={(e) => setDest(e.target.value)}>
            {DESTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="fld">التفاصيل<textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="مثال: في كسر بالرجل اليمين، الزبون مش موجود بالبيت…" style={{ minHeight: 80 }} /></label>
        <div className="sub" style={{ textAlign: "start" }}>
          {dest === "factory" ? "بترجع لمخزن الداخل أول وبتطلع بقائمة «مرتجعات للمنجرة»، ولما توصل المنجرة بترجع مش جاهزة وبتمشي من جديد." : dest === "redeliver" ? "بترجع لمخزن الداخل وبتطلع على طول بقائمة التوصيل الجديد." : "بترجع لبضاعة مخزن الداخل."} وبتنشال من المبيعات لحد ما تتسلّم من جديد.
        </div>
        {err ? <div style={{ color: "var(--er)" }}>{err}</div> : null}
        <div className="acts">
          <button type="button" className="btn" disabled={pending} onClick={() => setOpen(false)}>إلغاء</button>
          <button type="button" className="btn pri" disabled={pending} onClick={() => start(async () => {
            if (reason === "other" && !why.trim()) { setErr("اكتب شو السبب"); return; }
            const r = await returnOrder(orderId, shipId, reason, dest, details, why);
            if (r.error) { setErr(r.error); return; }
            setOpen(false); router.refresh();
          })}>{pending ? "…" : "تأكيد الإرجاع"}</button>
        </div>
      </div>
    </div>
  );
}
