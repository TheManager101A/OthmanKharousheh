"use client";

import { useActionState, useState } from "react";
import { createVoucher } from "@/app/(app)/finance/acc-actions";
import { Submit, type FS } from "@/components/forms";
import { SearchSelect } from "@/components/search-select";

type Acc = { id: string; code: string; name: string };
type Line = { a: string; d: string; c: string; n: string };
const fmt = (v: number) => (Math.round(v * 100) / 100).toLocaleString("en-US");

/** سند قبض / دفع (طرفين) أو سند قيد (أكثر من سطر). */
export function VoucherForm({ kind, accounts, boxes, todayStr }: { kind: "receipt" | "payment" | "journal"; accounts: Acc[]; boxes: Acc[]; todayStr: string }) {
  const [state, run] = useActionState(createVoucher, {} as FS);
  const [box, setBox] = useState(boxes[0]?.id ?? "");
  const [other, setOther] = useState("");
  const [amount, setAmount] = useState("");
  const [lines, setLines] = useState<Line[]>([{ a: "", d: "", c: "", n: "" }, { a: "", d: "", c: "", n: "" }]);
  const td = lines.reduce((s, l) => s + (Number(l.d) || 0), 0), tc = lines.reduce((s, l) => s + (Number(l.c) || 0), 0);
  const amt = Number(amount) || 0;
  const payload: { a: string; d: number; c: number; n?: string }[] = kind === "journal"
    ? lines.filter((l) => l.a && (Number(l.d) || Number(l.c))).map((l) => ({ a: l.a, d: Number(l.d) || 0, c: Number(l.c) || 0, n: l.n }))
    : kind === "receipt" ? [{ a: box, d: amt, c: 0 }, { a: other, d: 0, c: amt }] : [{ a: other, d: amt, c: 0 }, { a: box, d: 0, c: amt }];
  const opt = (list: Acc[]) => list.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>);
  const set = (i: number, p: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  return (
    <form action={run} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="lines" value={JSON.stringify(payload)} />
      <div className="frm">
        <label className="fld">التاريخ<input className="inp" type="date" name="entry_date" defaultValue={todayStr} required /></label>
        <label className="fld" style={{ gridColumn: "span 2" }}>البيان<input className="inp" name="description" required placeholder={kind === "receipt" ? "مثال: قبض دفعة من المعرض" : kind === "payment" ? "مثال: دفع أجرة نقل" : "مثال: قيد تسوية"} /></label>
      </div>
      {kind !== "journal" ? (
        <div className="frm">
          <label className="fld">{kind === "receipt" ? "المقبوض إلى (الصندوق / البنك)" : "المدفوع من (الصندوق / البنك)"}<select className="sel" value={box} onChange={(e) => setBox(e.target.value)} required>{opt(boxes)}</select></label>
          <label className="fld">{kind === "receipt" ? "من حساب" : "إلى حساب"}<select className="sel" value={other} onChange={(e) => setOther(e.target.value)} required><option value="">— اختار الحساب —</option>{opt(accounts)}</select></label>
          <label className="fld">المبلغ ₪<input className="inp" type="number" min="0.01" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
        </div>
      ) : (
        <div className="tw"><table>
          <thead><tr><th>الحساب</th><th>مدين</th><th>دائن</th><th>البيان</th><th></th></tr></thead>
          <tbody>{lines.map((l, i) => (
            <tr key={i}>
              <td style={{ minWidth: 280 }}><SearchSelect options={accounts.map((a) => ({ id: a.id, label: `${a.code} — ${a.name}` }))} value={l.a} onChange={(id) => set(i, { a: id })} placeholder="ابحث عن الحساب بالاسم أو الرقم…" /></td>
              <td><input className="inp num" type="number" min="0" step="any" value={l.d} onChange={(e) => set(i, { d: e.target.value, c: e.target.value ? "" : l.c })} style={{ width: 120 }} /></td>
              <td><input className="inp num" type="number" min="0" step="any" value={l.c} onChange={(e) => set(i, { c: e.target.value, d: e.target.value ? "" : l.d })} style={{ width: 120 }} /></td>
              <td><input className="inp" value={l.n} onChange={(e) => set(i, { n: e.target.value })} /></td>
              <td>{lines.length > 2 ? <button type="button" className="btn sm dng" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button> : null}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr style={{ fontWeight: 700 }}><td><button type="button" className="btn sm" onClick={() => setLines([...lines, { a: "", d: "", c: "", n: "" }])}>＋ سطر</button></td><td className="num">{fmt(td)}</td><td className="num">{fmt(tc)}</td>
            <td colSpan={2}>{td > 0 && Math.abs(td - tc) < 0.005 ? <span style={{ color: "var(--ok)" }}>✓ القيد متوازن</span> : <span style={{ color: "var(--er)" }}>الفرق: {fmt(td - tc)}</span>}</td></tr></tfoot>
        </table></div>
      )}
      {state.error ? <div className="msg-er">{state.error}</div> : null}
      <Submit className="btn gold">✓ حفظ السند</Submit>
    </form>
  );
}
