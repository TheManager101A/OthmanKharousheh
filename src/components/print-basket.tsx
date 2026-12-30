"use client";

import "@fontsource/cairo/arabic-400.css";
import "@fontsource/cairo/arabic-700.css";
import "@fontsource/cairo/latin-400.css";
import "@fontsource/cairo/latin-700.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markPrinted, toggleBasket } from "@/app/(app)/orders/actions";
import { HoverCard } from "@/components/hover-card";

export type BasketRow = {
  id: string; code: string | null; no: number; cust_name: string | null; cust_phone: string | null; statement: string | null;
  details: string; drawing: string | null; fabric_name: string | null; order_date: string; due_date: string | null; urgent: boolean; printed_at: string | null;
  ref: string; notes: string; qty: number | null;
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
  // 6 طلبيات بالصفحة كحد أقصى، وأكتر من هيك صفحة جديدة؛ ومساحة كل طلبية حسب تفاصيلها
  const pages = Array.from({ length: Math.ceil(chosen.length / 6) }, (_, i) => chosen.slice(i * 6, i * 6 + 6));
  const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem" }).format(new Date());
  const title = kind === "carp" ? "طلبية النجار" : "طلبية القصيص";
  const mark = (printedNow: boolean) => start(async () => { await markPrinted(sel, kind, printedNow); setSel([]); router.refresh(); });
  const ready = kind === "carp" ? "خشب" : "قماش";
  const remove = (ids: string[]) => {
    if (!ids.length || !confirm(`شيل ${ids.length === 1 ? "الطلبية" : `${ids.length} طلبيات`} من السلة؟ رح ترجع «مش جاهزة ${ready}».`)) return;
    start(async () => { await toggleBasket(ids, kind, false); setSel((c) => c.filter((x) => !ids.includes(x))); router.refresh(); });
  };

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
            {canEdit && tab === "done" ? <button type="button" className="btn" disabled={!sel.length || pending} onClick={() => mark(false)}>↺ إرجاع لبانتظار الطباعة</button> : null}
            {canEdit ? <button type="button" className="btn" style={{ color: "var(--er)" }} disabled={!sel.length || pending} onClick={() => remove(sel)}>✕ شيل من السلة</button> : null}
          </div>
        </div>
        {list.length === 0 ? <div className="empty">{tab === "wait" ? `السلة فاضية — ابعت الطلبيات من سجل الطلبيات بزر «أرسل لسلة ${kind === "carp" ? "النجار" : "القصيص"}»` : "لا يوجد"}</div> : (
          <div className="bk-list">
            {list.map((r) => {
              const on = sel.includes(r.id);
              return (
                <label key={r.id} className={`bk-card${on ? " on" : ""}`}>
                  <span className="bk-chk"><input type="checkbox" checked={on} onChange={() => setSel(on ? sel.filter((x) => x !== r.id) : [...sel, r.id])} /></span>
                  <div>
                    <div className="bk-no num">{r.ref} <span className="sub" style={{ fontSize: 13, fontWeight: 600 }}>رمز المصنع {r.code ?? "—"}</span></div>
                    <div className="bk-st">{r.statement}</div>
                    <div className="bk-meta">
                      <span>الوسيط: <b>{r.cust_name ?? "—"}</b></span>
                      <span>التسليم: <b className="num">{dsh(r.due_date)}</b></span>
                      {r.qty ? <span>عدد القطع: <b className="num">{r.qty}</b></span> : null}
                      {kind === "cut" && r.fabric_name ? <span>القماش: <b>{r.fabric_name}</b></span> : null}
                      {r.printed_at ? <span>طُبعت: <b className="num">{dsh(r.printed_at.slice(0, 10))}</b></span> : null}
                    </div>
                    <div className="bk-body">
                      {r.details ? <div className="rich" dangerouslySetInnerHTML={{ __html: r.details }} /> : <div className="sub">ما في تفاصيل مكتوبة</div>}
                      {r.drawing ? <img src={r.drawing} alt="رسمة الطلبية" /> : null}
                    </div>
                  </div>
                  <div className="bk-side">
                    {r.urgent ? <span className="tag t-er">⚠ مستعجلة</span> : null}
                    {r.notes ? <HoverCard wide card={<><span className="hc-h">ملاحظات الطلبية</span><span style={{ whiteSpace: "pre-wrap" }}>{r.notes}</span></>}><span className="tag t-wn">📝 فيها ملاحظات</span></HoverCard> : null}
                    <Link href={`/orders/${r.id}`} className="btn sm" onClick={(e) => e.stopPropagation()}>فتح الطلبية</Link>
                    {canEdit ? <button type="button" className="btn sm" style={{ color: "var(--er)" }} disabled={pending} onClick={(e) => { e.preventDefault(); remove([r.id]); }}>✕ شيل من السلة</button> : null}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {n ? (
        <div className="pb-preview">
          <div className="screen-only sub" style={{ textAlign: "center", marginBottom: 10 }}>معاينة الطباعة — هيك رح تطلع الورقة ({n} {n === 1 ? "طلبية" : "طلبيات"})</div>
          {pages.map((page, pi) => (
          <div key={pi} className="pb-paper pb-page">
            <div className="pb-head"><b>{title}</b><span>{n} {n === 1 ? "طلبية" : "طلبيات"} · {today}{pages.length > 1 ? ` · صفحة ${pi + 1} من ${pages.length}` : ""}</span></div>
            <div className="pb-grid c1 pb-f16">
              {page.map((r) => (
                <div key={r.id} className="pb-card pb-rect">
                  <div className="pb-top">
                    <span><span className="pb-lbl">رقم الطلبية</span> <span className="pb-code num">{r.ref}</span></span>
                    <span><span className="pb-lbl">رمز المصنع</span> <b className="num">{r.code ?? "—"}</b></span>
                    <span className="num">التسليم: <b>{dsh(r.due_date)}</b></span>
                    {r.urgent ? <span className="pb-urgent">⚠ مستعجلة</span> : null}
                  </div>
                  <div className="pb-row">
                    <div className="pb-main">
                      <div className="pb-title">{r.statement}<span className="pb-sub">{r.cust_name ? ` · ${r.cust_name}` : ""}{r.qty ? ` · ${r.qty} قطع` : ""}{kind === "cut" && r.fabric_name ? ` · القماش: ${r.fabric_name}` : ""}</span></div>
                      <div className="rich" dangerouslySetInnerHTML={{ __html: r.details }} />
                    </div>
                    {r.drawing ? <img src={r.drawing} alt="" /> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
