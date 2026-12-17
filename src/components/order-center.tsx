"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { assignDepts, bulkNote, bulkUpdate, moveStage, setField } from "@/app/(app)/orders/actions";
import { DEPTS, PRIORITY, REGIONS, STAGES, stageOf, deptLabel } from "@/lib/meta";

export type CenterRow = {
  id: string; code: string | null; cust_name: string | null; region: string; stage: string; priority: string; urgent: boolean;
  due_date: string | null; late: boolean; remaining: number; sale_price: number; progress: number; depts: Record<string, number>; statement: string | null;
};

const fmt = (n: number) => Math.round(n || 0).toLocaleString("en-US");
const dsh = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—");
const Tag = ({ tone, children }: { tone: string; children: React.ReactNode }) => <span className={`tag t-${tone}`}>{children}</span>;
function Bar({ p }: { p: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 8, borderRadius: 5, background: "#efe6d6", overflow: "hidden", minWidth: 70 }}>
        <i style={{ display: "block", height: "100%", width: `${Math.min(100, p)}%`, background: p >= 100 ? "var(--ok)" : "var(--br)", borderRadius: 5 }} />
      </div>
      <b className="num" style={{ fontSize: 12, minWidth: 34 }}>{p}%</b>
    </div>
  );
}

export function OrderCenter({ rows, today, weekEnd, monthEnd, monthSales, canEdit }: {
  rows: CenterRow[]; today: string; weekEnd: string; monthEnd: string; monthSales: number; canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [kpi, setKpi] = useState("act");
  const [f, setF] = useState({ q: "", reg: "", stg: "", dep: "", pr: "", per: "", late: false });
  const [sel, setSel] = useState<string[]>([]);
  const [quick, setQuick] = useState<string | null>(null);
  const [bulk, setBulk] = useState<"" | "stage" | "dist" | "prio" | "post" | "note">("");
  const [bv, setBv] = useState<{ stage: string; depts: string[]; prio: string; date: string; note: string }>({ stage: "production", depts: [], prio: "h", date: "", note: "" });
  const [msg, setMsg] = useState("");

  const active = rows.filter((o) => !["sold", "cancelled"].includes(o.stage));
  const list = useMemo(() => rows.filter((o) => {
    if (kpi === "act" && ["sold", "cancelled"].includes(o.stage) && f.stg !== o.stage) return false;
    if (kpi === "late" && !o.late) return false;
    if (kpi === "prod" && !["production", "fabric_wait"].includes(o.stage)) return false;
    if (kpi === "ready" && !["ready", "loaded"].includes(o.stage)) return false;
    if (kpi === "rec" && !(o.remaining > 0)) return false;
    if (f.late && !o.late) return false;
    if (f.reg && o.region !== f.reg) return false;
    if (f.stg && o.stage !== f.stg) return false;
    if (f.dep && !(f.dep in o.depts)) return false;
    if (f.pr && o.priority !== f.pr) return false;
    if (f.per === "w" && (!o.due_date || o.due_date > weekEnd)) return false;
    if (f.per === "m" && (!o.due_date || o.due_date > monthEnd)) return false;
    if (f.q && !`${o.code} ${o.cust_name} ${o.statement}`.includes(f.q)) return false;
    return true;
  }), [rows, kpi, f, weekEnd, monthEnd]);

  const run = (p: Promise<{ ok?: string; error?: string }>) => start(async () => {
    const r = await p;
    setMsg(r.error ?? r.ok ?? "");
    if (r.ok) { setSel([]); setBulk(""); router.refresh(); }
    setTimeout(() => setMsg(""), 3000);
  });
  const exportCsv = (ids: string[]) => {
    const l = rows.filter((o) => ids.includes(o.id));
    const head = ["Order", "Customer", "Stage", "Priority", "Due", "Progress", "Total", "Remaining"];
    const csv = "\ufeff" + [head, ...l.map((o) => [o.code, o.cust_name, stageOf(o.stage).label, PRIORITY[o.priority]?.label, o.due_date ?? "", o.progress + "%", Math.round(o.sale_price), Math.round(o.remaining)])]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `orders-${today}.csv`; a.click();
  };
  const q = quick ? rows.find((o) => o.id === quick) : null;
  const K: [string, string, React.ReactNode, string][] = [
    ["act", "الطلبيات النشطة", active.length, "اضغط للتصفية"],
    ["late", "متأخرة", active.filter((o) => o.late).length, "تحتاج تدخّل"],
    ["prod", "قيد التصنيع", rows.filter((o) => ["production", "fabric_wait"].includes(o.stage)).length, "قماش · نجارة · تنجيد · تشطيب"],
    ["ready", "جاهزة للتسليم", rows.filter((o) => ["ready", "loaded"].includes(o.stage)).length, "جاهزة + محمّلة"],
    ["rec", "ذمم بانتظار التحصيل", fmt(active.reduce((a, o) => a + o.remaining, 0)) + " ₪", "من الطلبيات النشطة"],
  ];

  return (
    <>
      <div className="kpis">
        {K.map(([k, l, v, h]) => (
          <button key={k} type="button" className="kpi" onClick={() => { setKpi(k); setF((x) => ({ ...x, late: false })); setSel([]); }}
            style={{ cursor: "pointer", textAlign: "start", ...(kpi === k ? { borderColor: "var(--br)", background: "#fbf3e2", boxShadow: "0 0 0 3px rgba(184,137,63,.15)" } : {}) }}>
            <span>{l}</span><b>{v}</b><small>{h}</small>
          </button>
        ))}
        <Link href="/finance" className="kpi"><span>مبيعات الشهر</span><b>{fmt(monthSales)} ₪</b><small>افتح المالية ←</small></Link>
      </div>

      <div className="card">
        <div className="fl">
          <input className="inp" style={{ flex: "1 1 170px" }} placeholder="بحث برقم الطلبية أو الزبون…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <select className="sel" value={f.reg} onChange={(e) => setF({ ...f, reg: e.target.value })}><option value="">المنطقة: الكل</option>{Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <select className="sel" value={f.stg} onChange={(e) => setF({ ...f, stg: e.target.value })}><option value="">المرحلة: الكل</option>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
          <select className="sel" value={f.dep} onChange={(e) => setF({ ...f, dep: e.target.value })}><option value="">القسم: الكل</option>{DEPTS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select>
          <select className="sel" value={f.pr} onChange={(e) => setF({ ...f, pr: e.target.value })}><option value="">الأولوية: الكل</option>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <select className="sel" value={f.per} onChange={(e) => setF({ ...f, per: e.target.value })}><option value="">الفترة: الكل</option><option value="w">هذا الأسبوع</option><option value="m">هذا الشهر</option></select>
          <button type="button" className={`pill${f.late ? " on" : ""}`} onClick={() => setF({ ...f, late: !f.late })}>متأخرة فقط · {active.filter((o) => o.late).length}</button>
          <button type="button" className="btn sm" onClick={() => { setF({ q: "", reg: "", stg: "", dep: "", pr: "", per: "", late: false }); setKpi("all"); setSel([]); }}>مسح الفلاتر</button>
        </div>

        {sel.length && canEdit ? (
          <div style={{ background: "var(--wal)", color: "#f6ebd8", borderRadius: 14, padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="fl">
              <b>{sel.length} طلبيات محددة</b>
              {([["stage", "نقل لمرحلة"], ["dist", "توزيع على قسم"], ["prio", "تغيير الأولوية"], ["post", "تأجيل"], ["note", "ملاحظة"]] as const).map(([k, l]) => (
                <button key={k} type="button" className="btn sm" style={{ background: bulk === k ? "var(--br)" : "var(--wal3)", borderColor: "var(--wal3)", color: "#f6ebd8" }} onClick={() => setBulk(bulk === k ? "" : k)}>{l}</button>
              ))}
              <button type="button" className="btn sm" style={{ background: "var(--wal3)", borderColor: "var(--wal3)", color: "#f6ebd8" }} onClick={() => exportCsv(sel)}>تصدير</button>
            </div>
            {bulk ? (
              <div className="fl" style={{ background: "rgba(255,255,255,.06)", borderRadius: 10, padding: 10 }}>
                {bulk === "stage" ? (<><select className="sel" value={bv.stage} onChange={(e) => setBv({ ...bv, stage: e.target.value })}>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select><button type="button" className="btn sm gold" disabled={pending} onClick={() => run(moveStage(sel, bv.stage))}>نقل</button></>) : null}
                {bulk === "dist" ? (<>{DEPTS.map((d) => <label key={d.key} className="chk" style={{ color: "#f6ebd8" }}><input type="checkbox" checked={bv.depts.includes(d.key)} onChange={() => setBv({ ...bv, depts: bv.depts.includes(d.key) ? bv.depts.filter((x) => x !== d.key) : [...bv.depts, d.key] })} />{d.label} <span style={{ opacity: .6 }}>({d.weight}%)</span></label>)}<button type="button" className="btn sm gold" disabled={pending} onClick={() => run(assignDepts(sel, bv.depts))}>توزيع</button></>) : null}
                {bulk === "prio" ? (<><select className="sel" value={bv.prio} onChange={(e) => setBv({ ...bv, prio: e.target.value })}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select><button type="button" className="btn sm gold" disabled={pending} onClick={() => run(bulkUpdate(sel, "priority", bv.prio))}>حفظ</button></>) : null}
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
            <th>الطلبية</th><th>المرحلة</th><th>الأقسام</th><th style={{ minWidth: 130 }}>التقدم</th><th>الأولوية</th><th>التسليم</th><th>المتبقي</th><th></th>
          </tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id} style={sel.includes(o.id) ? { background: "#fbf3e2" } : undefined}>
                {canEdit ? <td><input type="checkbox" checked={sel.includes(o.id)} onChange={() => setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id])} /></td> : null}
                <td style={{ cursor: "pointer" }} onClick={() => setQuick(o.id)}><b className="num">{o.code}</b><div className="sub">{o.cust_name ?? "—"} · {REGIONS[o.region]?.label}</div></td>
                <td><Tag tone={stageOf(o.stage).tone}>{stageOf(o.stage).label}</Tag></td>
                <td style={{ maxWidth: 210 }}>{Object.keys(o.depts).map((k) => <span key={k} className="tag t-mu" style={{ fontSize: 11, padding: "2px 8px", margin: 1 }}>{deptLabel(k)}</span>)}{!Object.keys(o.depts).length ? <span className="sub">—</span> : null}</td>
                <td><Bar p={o.progress} /></td>
                <td><Tag tone={PRIORITY[o.priority]?.tone ?? "mu"}>{PRIORITY[o.priority]?.label}</Tag>{o.urgent ? <> <Tag tone="er">مستعجلة</Tag></> : null}</td>
                <td className={`num${o.late ? " late" : ""}`}>{dsh(o.due_date)}{o.late ? " ⚠" : ""}</td>
                <td className="num">{fmt(o.remaining)} ₪</td>
                <td style={{ whiteSpace: "nowrap" }}>{canEdit ? <button type="button" className="btn sm" onClick={() => setQuick(o.id)}>إجراء</button> : null} <Link className="btn sm" href={`/orders/${o.id}`}>⋯</Link></td>
              </tr>
            ))}
            {!list.length ? <tr><td colSpan={9}><div className="empty">{rows.length ? "لا توجد طلبيات مطابقة" : "لا توجد طلبيات بعد — ابدأ بإضافة طلبية جديدة"}</div></td></tr> : null}
          </tbody>
        </table></div>
      </div>

      {q && canEdit ? (
        <div className="card" style={{ borderColor: "var(--br)" }}>
          <div className="hd"><h2>إجراء سريع — <span className="num">{q.code}</span></h2><button type="button" className="btn sm" onClick={() => setQuick(null)}>✕</button></div>
          <div className="frm">
            <label className="fld">المرحلة<select className="sel" value={q.stage} onChange={(e) => run(moveStage([q.id], e.target.value))}>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
            <label className="fld">إضافة قسم<select className="sel" value="" onChange={(e) => e.target.value && run(assignDepts([q.id], [e.target.value]))}><option value="">—</option>{DEPTS.filter((d) => !(d.key in q.depts)).map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select></label>
            <label className="fld">الأولوية<select className="sel" value={q.priority} onChange={(e) => run(setField(q.id, "priority", e.target.value))}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
            <label className="fld">تأجيل التسليم إلى<input className="inp" type="date" defaultValue={q.due_date ?? ""} onChange={(e) => e.target.value && run(setField(q.id, "due_date", e.target.value))} /></label>
          </div>
          <div className="acts"><Link href={`/orders/${q.id}`} className="btn pri">فتح التفاصيل</Link></div>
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
