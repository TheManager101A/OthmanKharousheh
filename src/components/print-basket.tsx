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

/** Print basket: pick the orders, see the page arranged for that many orders, print them complete, then mark them printed. */
export function PrintBasket({ rows, kind, canEdit }: { rows: BasketRow[]; kind: "carp" | "cut"; canEdit: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"wait" | "done">("wait");
  const [urg, setUrg] = useState<"all" | "yes" | "no">("all");
  const byUrg = (r: BasketRow) => urg === "all" || (urg === "yes" ? r.urgent : !r.urgent);
  const waiting = rows.filter((r) => !r.printed_at && byUrg(r));
  const printed = rows.filter((r) => r.printed_at && byUrg(r));
  const base = rows.filter((r) => (tab === "wait" ? !r.printed_at : r.printed_at));
  const pickUrg = (u: "all" | "yes" | "no") => { setUrg(u); setSel((cur) => cur.filter((id) => { const r = rows.find((x) => x.id === id); return r && (u === "all" || (u === "yes" ? r.urgent : !r.urgent)); })); };
  const list = tab === "wait" ? waiting : printed;
  const [sel, setSel] = useState<string[]>([]);
  const chosen = sel.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as BasketRow[];
  const n = chosen.length;
  // الترتيب حسب العدد: طلبية أو ثنتين = عمود واحد بخط كبير، أكثر = عمودين، والخط بيصغر شوي مع العدد
  const cols = n <= 2 ? "c1" : "c2";
  const font = n <= 1 ? "f1" : n <= 2 ? "f2" : n <= 6 ? "f3" : "f4";
  const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem" }).format(new Date());
  const title = kind === "carp" ? "طلبية النجار" : "طلبية القصيص";
  const mark = (printedNow: boolean) => start(async () => { await markPrinted(sel, kind, printedNow); setSel([]); router.refresh(); });

  return (
    <>
      <div className="screen-only" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card">
          <div className="fl">
            <button type="button" className={`pill${tab === "wait" ? " on" : ""}`} onClick={() => { setTab("wait"); setSel(waiting.slice(0, 8).map((r) => r.id)); }}>بانتظار الطباعة · {waiting.length}</button>
            <button type="button" className={`pill${tab === "done" ? " on" : ""}`} onClick={() => { setTab("done"); setSel([]); }}>مطبوعة · {printed.length}</button>
            <span className="seg" role="radiogroup" aria-label="فلتر الاستعجال" style={{ marginInlineStart: 8 }}>
              <button type="button" className={`seg-b${urg === "all" ? " on" : ""}`} onClick={() => pickUrg("all")}>الكل · {base.length}</button>
              <button type="button" className={`seg-b l-e${urg === "yes" ? " on" : ""}`} onClick={() => pickUrg("yes")}>⚠ مستعجلة · {base.filter((r) => r.urgent).length}</button>
              <button type="button" className={`seg-b${urg === "no" ? " on" : ""}`} onClick={() => pickUrg("no")}>عادية · {base.filter((r) => !r.urgent).length}</button>
            </span>
            <span style={{ flex: 1 }} />
            <span className="sub">محدّد للطباعة: <b>{sel.length}</b>{sel.length ? ` — ${n <= 2 ? "عمود واحد بخط كبير" : "عمودين"}، كل طلبية كاملة` : " — اختار الطلبيات اللي بدك تطبعها"}</span>
            <button type="button" className="btn sm" onClick={() => setSel(sel.length === list.length ? [] : list.map((r) => r.id))}>{sel.length === list.length && list.length ? "إلغاء التحديد" : "تحديد الكل"}</button>
            <button type="button" className="btn pri" disabled={!sel.length} onClick={() => window.print()}>🖨 طباعة المحدّد ({sel.length})</button>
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

      {n ? (
        <div className="pb-preview">
          <div className="screen-only sub" style={{ textAlign: "center", marginBottom: 10 }}>معاينة الطباعة — هيك رح تطلع الورقة ({n} {n === 1 ? "طلبية" : "طلبيات"})</div>
          <div className="pb-paper">
            <div className="pb-head"><b>{title}</b><span>{n} {n === 1 ? "طلبية" : "طلبيات"} · {today}</span></div>
            <div className={`pb-grid ${cols} ${font}`}>
              {chosen.map((r) => (
                <div key={r.id} className="pb-card">
                  <div className="pb-top"><span className="pb-code num">{r.code}</span>{r.urgent ? <span className="pb-urgent">⚠ مستعجلة</span> : null}</div>
                  <div className="pb-meta"><span>{r.cust_name ?? ""}</span><span className="num">التسليم: {dsh(r.due_date)}</span></div>
                  <div className="pb-title">{r.statement}</div>
                  {kind === "cut" && r.fabric_name ? <div className="pb-meta">القماش: <b>{r.fabric_name}</b></div> : null}
                  <div className="rich" dangerouslySetInnerHTML={{ __html: r.details }} />
                  {r.drawing ? <img src={r.drawing} alt="" /> : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
