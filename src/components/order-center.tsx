"use client";

import Link from "next/link";
import { ono } from "@/lib/format";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { bulkNote, bulkUpdate, moveStage, setField } from "@/app/(app)/orders/actions";
import { PRIORITY, STAGES, stageOf } from "@/lib/meta";

export type CenterRow = {
  id: string; code: string | null; dealer_ref: string | null; cust_name: string | null; region: string; stage: string; priority: string; urgent: boolean;
  wood: boolean; fabricReady: boolean; mfg: boolean; fab: "todo" | "ordered" | "arrived" | null;
  due_date: string | null; late: boolean; remaining: number; sale_price: number; progress: number; depts: Record<string, number>; statement: string | null;
};

const fmt = (n: number) => Math.round(n || 0).toLocaleString("en-US");
const dsh = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—");
const Tag = ({ tone, children }: { tone: string; children: React.ReactNode }) => <span className={`tag t-${tone}`}>{children}</span>;
export function OrderCenter({ rows, today, weekEnd, monthEnd, canEdit }: {
  rows: CenterRow[]; today: string; weekEnd: string; monthEnd: string; canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({ q: "", reg: "", stg: "", dep: "", pr: "", per: "", late: false });
  const [sel, setSel] = useState<string[]>([]);
  const [quick, setQuick] = useState<string | null>(null);
  const [bulk, setBulk] = useState<"" | "stage" | "dist" | "prio" | "post" | "note">("");
  const [bv, setBv] = useState<{ stage: string; depts: string[]; prio: string; date: string; note: string }>({ stage: "production", depts: [], prio: "h", date: "", note: "" });
  const [msg, setMsg] = useState("");

  const active = rows.filter((o) => !["sold", "cancelled"].includes(o.stage));
  const list = useMemo(() => rows.filter((o) => {
    if (f.late && !o.late) return false;
    if (f.reg && o.region !== f.reg) return false;
    if (f.stg && !f.stg.startsWith("x:") && o.stage !== f.stg) return false;
    if (f.stg === "x:urgent" && !o.urgent) return false;
    if (f.stg === "x:wood" && !o.wood) return false;
    if (f.stg === "x:fabric" && !o.fabricReady) return false;
    if (f.stg === "x:mfg" && !o.mfg) return false;
    if (f.stg === "x:fab_todo" && o.fab !== "todo") return false;
    if (f.stg === "x:fab_ordered" && o.fab !== "ordered") return false;
    if (f.stg === "x:fab_arrived" && o.fab !== "arrived") return false;
    if (f.dep && !(f.dep in o.depts)) return false;
    if (f.pr && o.priority !== f.pr) return false;
    if (f.per === "w" && (!o.due_date || o.due_date > weekEnd)) return false;
    if (f.per === "m" && (!o.due_date || o.due_date > monthEnd)) return false;
    if (f.q && !`${o.code} ${o.dealer_ref ?? ""} ${o.cust_name} ${o.statement}`.includes(f.q)) return false;
    return true;
  }), [rows, f, weekEnd, monthEnd]);

  const run = (p: Promise<{ ok?: string; error?: string }>) => start(async () => {
    const r = await p;
    setMsg(r.error ?? r.ok ?? "");
    if (r.ok) { setSel([]); setBulk(""); router.refresh(); }
    setTimeout(() => setMsg(""), 3000);
  });
  const exportCsv = (ids: string[]) => {
    const l = rows.filter((o) => ids.includes(o.id));
    const head = ["Order", "Customer", "Stage", "Priority", "Due", "Progress", "Total", "Remaining"];
    const csv = "\ufeff" + [head, ...l.map((o) => [ono(o), o.cust_name, stageOf(o.stage).label, PRIORITY[o.priority]?.label, o.due_date ?? "", o.progress + "%", Math.round(o.sale_price), Math.round(o.remaining)])]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `orders-${today}.csv`; a.click();
  };
  const q = quick ? rows.find((o) => o.id === quick) : null;
  return (
    <>
      <div className="card">
        <div className="fl">
          <input className="inp" style={{ flex: "1 1 170px" }} placeholder="بحث برقم الطلبية أو الزبون…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <select className="sel" value={f.stg} onChange={(e) => setF({ ...f, stg: e.target.value })}><option value="">المرحلة: الكل</option>
            <optgroup label="المرحلة">{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</optgroup>
            <optgroup label="حالة الطلبية">
              <option value="x:urgent">⚠ مستعجلة · {active.filter((o) => o.urgent).length}</option>
              <option value="x:wood">جاهزة الخشب · {active.filter((o) => o.wood).length}</option>
              <option value="x:fabric">جاهزة القماش · {active.filter((o) => o.fabricReady).length}</option>
              <option value="x:mfg">جاهزة التصنيع · {active.filter((o) => o.mfg).length}</option>
            </optgroup>
            <optgroup label="القماش">
              <option value="x:fab_todo">لسا ما تم طلب القماش · {active.filter((o) => o.fab === "todo").length}</option>
              <option value="x:fab_ordered">تم طلب القماش (بالطريق) · {active.filter((o) => o.fab === "ordered").length}</option>
              <option value="x:fab_arrived">وصل القماش · {active.filter((o) => o.fab === "arrived").length}</option>
            </optgroup></select>
          <select className="sel" value={f.per} onChange={(e) => setF({ ...f, per: e.target.value })}><option value="">الفترة: الكل</option><option value="w">هذا الأسبوع</option><option value="m">هذا الشهر</option></select>
          <button type="button" className={`pill${f.late ? " on" : ""}`} onClick={() => setF({ ...f, late: !f.late })}>متأخرة فقط · {active.filter((o) => o.late).length}</button>
          <button type="button" className="btn sm" onClick={() => { setF({ q: "", reg: "", stg: "", dep: "", pr: "", per: "", late: false }); setSel([]); }}>مسح الفلاتر</button>
        </div>

        {sel.length && canEdit ? (
          <div style={{ background: "var(--wal)", color: "#f6ebd8", borderRadius: 14, padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="fl">
              <b>{sel.length} طلبيات محددة</b>
              {([["stage", "نقل لمرحلة"], ["post", "تأجيل التسليم"], ["note", "ملاحظة"]] as const).map(([k, l]) => (
                <button key={k} type="button" className="btn sm" style={{ background: bulk === k ? "var(--br)" : "var(--wal3)", borderColor: "var(--wal3)", color: "#f6ebd8" }} onClick={() => setBulk(bulk === k ? "" : k)}>{l}</button>
              ))}
              <button type="button" className="btn sm" style={{ background: "var(--wal3)", borderColor: "var(--wal3)", color: "#f6ebd8" }} onClick={() => exportCsv(sel)}>تصدير</button>
            </div>
            {bulk ? (
              <div className="fl" style={{ background: "rgba(255,255,255,.06)", borderRadius: 10, padding: 10 }}>
                {bulk === "stage" ? (<><select className="sel" value={bv.stage} onChange={(e) => setBv({ ...bv, stage: e.target.value })}>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select><button type="button" className="btn sm gold" disabled={pending} onClick={() => run(moveStage(sel, bv.stage))}>نقل</button></>) : null}
                {bulk === "post" ? (<><input className="inp" type="date" value={bv.date} onChange={(e) => setBv({ ...bv, date: e.target.value })} /><button type="button" className="btn sm gold" disabled={pending || !bv.date} onClick={() => run(bulkUpdate(sel, "due_date", bv.date))}>تأجيل</button></>) : null}
                {bulk === "note" ? (<><input className="inp" style={{ flex: 1 }} placeholder="اكتب الملاحظة…" value={bv.note} onChange={(e) => setBv({ ...bv, note: e.target.value })} /><button type="button" className="btn sm gold" disabled={pending} onClick={() => run(bulkNote(sel, bv.note))}>إضافة</button></>) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {msg ? <div className="msg-ok">{msg}</div> : null}

        <div className="tw"><table>
          <thead><tr>
            {canEdit ? <th><input type="checkbox" checked={!!sel.length && sel.length === list.length} onChange={() => setSel(sel.length === list.length ? [] : list.map((o) => o.id))} /></th> : null}
            <th>الطلبية</th><th>البيان</th><th>المرحلة</th><th>التسليم</th><th>سعر البيع</th><th>المتبقي</th><th></th>
          </tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id} style={sel.includes(o.id) ? { background: "#fbf3e2" } : undefined}>
                {canEdit ? <td><input type="checkbox" checked={sel.includes(o.id)} onChange={() => setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id])} /></td> : null}
                <td style={{ cursor: "pointer" }} onClick={() => setQuick(o.id)}><b className="num">{ono(o)}</b><div className="sub">{o.cust_name ?? "—"}</div></td>
                <td>{o.statement}{o.urgent ? <> <Tag tone="er">مستعجلة</Tag></> : null}</td>
                <td><Tag tone={stageOf(o.stage).tone}>{stageOf(o.stage).label}</Tag></td>
                <td className={`num${o.late ? " late" : ""}`}>{dsh(o.due_date)}{o.late ? " ⚠" : ""}</td>
                <td className="num">{fmt(o.sale_price)} ₪</td>
                <td className="num" style={o.remaining > 0 ? { color: "var(--er)", fontWeight: 700 } : undefined}>{fmt(o.remaining)} ₪</td>
                <td style={{ whiteSpace: "nowrap" }}>{canEdit ? <button type="button" className="btn sm" onClick={() => setQuick(o.id)}>إجراء</button> : null} <Link className="btn sm" href={`/orders/${o.id}`}>⋯</Link></td>
              </tr>
            ))}
            {!list.length ? <tr><td colSpan={8}><div className="empty">{rows.length ? "لا توجد طلبيات مطابقة" : "لا توجد طلبيات بعد — ابدأ بإضافة طلبية جديدة"}</div></td></tr> : null}
          </tbody>
        </table></div>
      </div>

      {q && canEdit ? (
        <div className="card" style={{ borderColor: "var(--br)" }}>
          <div className="hd"><h2>إجراء سريع — <span className="num">{ono(q)}</span></h2><button type="button" className="btn sm" onClick={() => setQuick(null)}>✕</button></div>
          <div className="frm">
            <label className="fld">المرحلة<select className="sel" value={q.stage} onChange={(e) => run(moveStage([q.id], e.target.value))}>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
            <label className="fld">تأجيل التسليم إلى<input className="inp" type="date" defaultValue={q.due_date ?? ""} onChange={(e) => e.target.value && run(setField(q.id, "due_date", e.target.value))} /></label>
          </div>
          <div className="acts"><Link href={`/orders/${q.id}`} className="btn pri">فتح التفاصيل</Link><Link href={`/orders/${q.id}/edit`} className="btn">✎ تعديل</Link></div>
        </div>
      ) : null}
    </>
  );
}

export function DecisionButtons({ id, decideAction }: { id: string; decideAction: (id: string, ok: boolean) => Promise<{ ok?: string; error?: string }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (ok: boolean) => start(async () => { await decideAction(id, ok); router.refresh(); });
  return (
    <div className="acts">
      <button type="button" className="btn sm pri" disabled={pending} onClick={() => go(true)}>اعتماد</button>
      <button type="button" className="btn sm dng" disabled={pending} onClick={() => go(false)}>رفض</button>
    </div>
  );
}
