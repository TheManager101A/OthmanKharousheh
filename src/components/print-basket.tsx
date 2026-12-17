"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markPrinted } from "@/app/(app)/orders/actions";

export type BasketRow = {
  id: string; code: string | null; no: number; cust_name: string | null; cust_phone: string | null; statement: string | null;
  details: string; drawing: string | null; fabric_name: string | null; order_date: string; due_date: string | null; urgent: boolean; printed_at: string | null;
};

const dsh = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : "—");

/** Print basket: pick orders, print them 8 per A4 page as squares, then mark them printed. */
export function PrintBasket({ rows, kind, canEdit }: { rows: BasketRow[]; kind: "carp" | "cut"; canEdit: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"wait" | "done">("wait");
  const waiting = rows.filter((r) => !r.printed_at);
  const printed = rows.filter((r) => r.printed_at);
  const list = tab === "wait" ? waiting : printed;
  const [sel, setSel] = useState<string[]>(waiting.slice(0, 8).map((r) => r.id));
  const chosen = rows.filter((r) => sel.includes(r.id));
  const pages: BasketRow[][] = [];
  for (let i = 0; i < chosen.length; i += 8) pages.push(chosen.slice(i, i + 8));
  const title = kind === "carp" ? "طلبية النجار" : "طلبية القصيص";
  const mark = (printedNow: boolean) => start(async () => { await markPrinted(sel, kind, printedNow); setSel([]); router.refresh(); });

  return (
    <>
      <div className="screen-only" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card">
          <div className="fl">
            <button type="button" className={`pill${tab === "wait" ? " on" : ""}`} onClick={() => { setTab("wait"); setSel(waiting.slice(0, 8).map((r) => r.id)); }}>بانتظار الطباعة · {waiting.length}</button>
            <button type="button" className={`pill${tab === "done" ? " on" : ""}`} onClick={() => { setTab("done"); setSel([]); }}>مطبوعة · {printed.length}</button>
            <span style={{ flex: 1 }} />
            <span className="sub">محدّد: <b>{sel.length}</b> — {pages.length ? `${pages.length} ورقة A4 (8 طلبيات بكل ورقة)` : "اختر طلبيات للطباعة"}</span>
            <button type="button" className="btn sm" onClick={() => setSel(list.slice(0, 8).map((r) => r.id))}>أول 8</button>
            <button type="button" className="btn sm" onClick={() => setSel(sel.length === list.length ? [] : list.map((r) => r.id))}>تحديد الكل</button>
            <button type="button" className="btn pri" disabled={!sel.length} onClick={() => window.print()}>🖨 طباعة المحدّد</button>
            {canEdit && tab === "wait" ? <button type="button" className="btn gold" disabled={!sel.length || pending} onClick={() => mark(true)}>✓ تم طباعتها</button> : null}
            {canEdit && tab === "done" ? <button type="button" className="btn" disabled={!sel.length || pending} onClick={() => mark(false)}>↺ إرجاع لسلة الطباعة</button> : null}
          </div>
        </div>
        {list.length === 0 ? <div className="empty">{tab === "wait" ? `لا يوجد ${title} بانتظار الطباعة ✓` : "لا يوجد"}</div> : (
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {list.map((r) => {
              const on = sel.includes(r.id);
              return (
                <label key={r.id} className="card" style={{ cursor: "pointer", gap: 6, borderColor: on ? "var(--br)" : undefined, background: on ? "#fbf3e2" : undefined }}>
                  <div className="rowb">
                    <span className="chk"><input type="checkbox" checked={on} onChange={() => setSel(on ? sel.filter((x) => x !== r.id) : [...sel, r.id])} /><b className="num">{r.code}</b></span>
                    {r.urgent ? <span className="tag t-er">مستعجلة</span> : null}
                  </div>
                  <b>{r.statement}</b>
                  <span className="sub">{r.cust_name} · التسليم {dsh(r.due_date)}{r.printed_at ? ` · طُبعت ${dsh(r.printed_at.slice(0, 10))}` : ""}</span>
                  <div className="rich" style={{ fontSize: 13, background: "var(--bg)", borderRadius: 8, padding: 8, maxHeight: 140, overflow: "auto" }} dangerouslySetInnerHTML={{ __html: r.details }} />
                  {r.drawing ? <img src={r.drawing} alt="" className="drawing" /> : null}
                  <Link href={`/orders/${r.id}`} className="sub" style={{ color: "var(--br)" }} onClick={(e) => e.stopPropagation()}>فتح الطلبية ←</Link>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="print-only">
        {pages.map((pg, i) => (
          <div key={i} className="sq-page">
            {pg.map((r) => (
              <div key={r.id} className="sq">
                <div className="sq-h"><b>{title}</b><b className="num">{r.code}</b></div>
                <div className="sq-m"><span>{r.cust_name}</span><span className="num">التسليم {dsh(r.due_date)}</span></div>
                <div className="sq-t">{r.statement}{r.urgent ? " — ⚠ مستعجلة" : ""}</div>
                {kind === "cut" && r.fabric_name ? <div className="sq-m">القماش: <b>{r.fabric_name}</b></div> : null}
                <div className="sq-d"><div className="rich" dangerouslySetInnerHTML={{ __html: r.details }} />{r.drawing ? <img src={r.drawing} alt="" /> : null}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
