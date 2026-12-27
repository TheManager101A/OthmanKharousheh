"use client";

import { useState } from "react";
import { saveExpenseVoucher, savePaymentVoucher, savePurchaseInvoice, saveReceipt, saveSaleInvoice } from "@/app/(app)/finance/pro-actions";
import { ActionForm, Submit } from "@/components/forms";
import { SearchSelect, type SOpt } from "@/components/search-select";

const fmt = (v: number) => (Math.round(v * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
type Chq = { no: string; bank: string; due: string; amount: string };
const emptyChq = (): Chq => ({ no: "", bank: "", due: "", amount: "" });

function ChequeRows({ rows, set, title }: { rows: Chq[]; set: (r: Chq[]) => void; title: string }) {
  const up = (i: number, p: Partial<Chq>) => set(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <div className="card" style={{ background: "#fffdf8" }}>
      <div className="rowb"><b>{title}</b><button type="button" className="btn sm" onClick={() => set([...rows, emptyChq()])}>＋ شيك</button></div>
      {rows.length === 0 ? <span className="sub" style={{ textAlign: "start" }}>ما في شيكات — اكبس «＋ شيك» إذا الدفع أو جزء منه بشيك.</span> : (
        <div className="tw"><table className="lines-t">
          <thead><tr><th>رقم الشيك</th><th>البنك</th><th>تاريخ الاستحقاق</th><th>المبلغ ₪</th><th></th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}>
              <td><input className="inp num" value={r.no} onChange={(e) => up(i, { no: e.target.value })} required /></td>
              <td><input className="inp" value={r.bank} onChange={(e) => up(i, { bank: e.target.value })} placeholder="مثال: بنك فلسطين" /></td>
              <td><input className="inp" type="date" value={r.due} onChange={(e) => up(i, { due: e.target.value })} required /></td>
              <td><input className="inp num" type="number" min="0.01" step="any" value={r.amount} onChange={(e) => up(i, { amount: e.target.value })} required style={{ width: 120 }} /></td>
              <td><button type="button" className="btn sm dng" onClick={() => set(rows.filter((_, j) => j !== i))}>✕</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

/** سند قبض / سند صرف: نقدي و/أو شيكات (وبالصرف: تجيير شيكات من المحفظة). */
export function VoucherProForm({ kind, parties, boxes, portfolio = [], todayStr, defaultParty }: {
  kind: "receipt" | "payment"; parties: SOpt[]; boxes: SOpt[]; portfolio?: { id: string; label: string; amount: number }[]; todayStr: string; defaultParty?: string;
}) {
  const [cash, setCash] = useState("");
  const [cheques, setCheques] = useState<Chq[]>([]);
  const [endorse, setEndorse] = useState<string[]>([]);
  const chq = cheques.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const end = portfolio.filter((p) => endorse.includes(p.id)).reduce((s, p) => s + p.amount, 0);
  const total = (Number(cash) || 0) + chq + end;
  const rec = kind === "receipt";
  return (
    <ActionForm action={rec ? saveReceipt : savePaymentVoucher} resetOnOk>
      <input type="hidden" name="cheques" value={JSON.stringify(cheques)} />
      <input type="hidden" name="endorse" value={JSON.stringify(endorse)} />
      <div className="frm">
        <label className="fld">التاريخ<input className="inp" type="date" name="date" defaultValue={todayStr} required /></label>
        <label className="fld" style={{ gridColumn: "span 2" }}>{rec ? "مقبوض من حساب" : "مصروف لحساب"}<SearchSelect name="party" options={parties} defaultValue={defaultParty} required placeholder="ابحث باسم الزبون أو المورد أو الحساب أو رقمه…" /></label>
        <label className="fld full">البيان<input className="inp" name="description" required placeholder={rec ? "مثال: دفعة من حساب المعرض" : "مثال: دفعة للمورد عن فاتورة 15"} /></label>
      </div>
      <div className="frm">
        <label className="fld">{rec ? "نقدي — المبلغ ₪" : "نقدي — المبلغ ₪"}<input className="inp num" type="number" name="cash" min="0" step="any" value={cash} onChange={(e) => setCash(e.target.value)} placeholder="0" /></label>
        <label className="fld">{rec ? "النقدي لـ" : "النقدي من"}<select className="sel" name="box">{boxes.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
      </div>
      <ChequeRows rows={cheques} set={setCheques} title={rec ? "🧾 شيكات مقبوضة" : "🧾 شيكات صادرة من عنا"} />
      {!rec ? (
        <div className="card" style={{ background: "#fffdf8" }}>
          <b>↪ تجيير شيكات من المحفظة</b>
          {portfolio.length === 0 ? <span className="sub" style={{ textAlign: "start" }}>ما في شيكات واردة بالمحفظة.</span> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 220, overflow: "auto" }}>
              {portfolio.map((p) => (
                <label key={p.id} className="chk"><input type="checkbox" checked={endorse.includes(p.id)} onChange={(e) => setEndorse(e.target.checked ? [...endorse, p.id] : endorse.filter((x) => x !== p.id))} /> {p.label}</label>
              ))}
            </div>
          )}
        </div>
      ) : null}
      <div className="rowb" style={{ fontWeight: 700, fontSize: 15 }}>
        <span>مجموع السند: نقدي {fmt(Number(cash) || 0)} + شيكات {fmt(chq)}{!rec ? ` + مجيّرة ${fmt(end)}` : ""}</span><span>= {fmt(total)} ₪</span>
      </div>
      <Submit className="btn gold">✓ حفظ {rec ? "سند القبض" : "سند الصرف"}</Submit>
    </ActionForm>
  );
}

type Item = { id: string; name: string; unit: string; price: number; cost: number; pur_kind: string; code: string | null };
type Line = { item_id: string; description: string; qty: string; unit: string; price: string; kind: string };
const emptyLine = (): Line => ({ item_id: "", description: "", qty: "1", unit: "قطعة", price: "", kind: "" });

/** فاتورة مبيعات أو مشتريات بأكثر من صنف: صنف، كمية، وحدة، سعر. */
export function InvoiceLinesForm({ kind, parties, items, purKinds, orders = [], todayStr, defaultParty }: {
  kind: "sale" | "purchase"; parties: SOpt[]; items: Item[]; purKinds: Record<string, string>; orders?: SOpt[]; todayStr: string; defaultParty?: string;
}) {
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [paid, setPaid] = useState("");
  const sale = kind === "sale";
  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const up = (i: number, p: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const pickItem = (i: number, id: string) => {
    const it = items.find((x) => x.id === id);
    up(i, it ? { item_id: id, description: it.name, unit: it.unit, price: String(sale ? it.price : it.cost || ""), kind: it.pur_kind } : { item_id: "" });
  };
  const itemOpts: SOpt[] = items.map((x) => ({ id: x.id, label: `${x.code ? x.code + " — " : ""}${x.name}`, sub: `${sale ? x.price : x.cost} ₪ / ${x.unit}` }));
  return (
    <ActionForm action={sale ? saveSaleInvoice : savePurchaseInvoice}>
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <div className="frm">
        <label className="fld" style={{ gridColumn: "span 2" }}>{sale ? "الزبون" : "المورد"}<SearchSelect name="party" options={parties} defaultValue={defaultParty} emptyLabel={sale ? "زبون نقدي (بدون حساب)" : "بدون مورد"} placeholder={sale ? "ابحث باسم الزبون أو رقمه…" : "ابحث باسم المورد…"} /></label>
        <label className="fld">التاريخ<input className="inp" type="date" name="date" defaultValue={todayStr} required /></label>
        <label className="fld full">البيان (اختياري)<input className="inp" name="description" placeholder="إذا تركته فاضي بينكتب من أسماء الأصناف" /></label>
        {!sale && orders.length ? <label className="fld" style={{ gridColumn: "span 2" }}>لطلبية (اختياري)<SearchSelect name="order_id" options={orders} emptyLabel="—" placeholder="رقم الطلبية…" /></label> : null}
      </div>
      <div className="tw"><table className="lines-t">
        <thead><tr><th style={{ minWidth: 200 }}>الصنف</th><th style={{ minWidth: 200 }}>الوصف</th><th>الكمية</th><th>الوحدة</th><th>السعر ₪</th>{!sale ? <th>نوع المشتريات</th> : null}<th>المجموع</th><th></th></tr></thead>
        <tbody>{lines.map((l, i) => (
          <tr key={i}>
            <td><SearchSelect options={itemOpts} value={l.item_id} onChange={(id) => pickItem(i, id)} emptyLabel="— صنف غير معرّف —" placeholder="ابحث عن صنف…" /></td>
            <td><input className="inp" value={l.description} onChange={(e) => up(i, { description: e.target.value })} required placeholder="اسم الصنف" /></td>
            <td><input className="inp num" type="number" min="0.001" step="any" value={l.qty} onChange={(e) => up(i, { qty: e.target.value })} required style={{ width: 80 }} /></td>
            <td><input className="inp" value={l.unit} onChange={(e) => up(i, { unit: e.target.value })} style={{ width: 80 }} /></td>
            <td><input className="inp num" type="number" min="0" step="any" value={l.price} onChange={(e) => up(i, { price: e.target.value })} required style={{ width: 100 }} /></td>
            {!sale ? <td><select className="sel" value={l.kind} onChange={(e) => up(i, { kind: e.target.value })}><option value="">أخرى</option>{Object.entries(purKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td> : null}
            <td className="num"><b>{fmt((Number(l.qty) || 0) * (Number(l.price) || 0))}</b></td>
            <td>{lines.length > 1 ? <button type="button" className="btn sm dng" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button> : null}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={sale ? 5 : 6}><button type="button" className="btn sm" onClick={() => setLines([...lines, emptyLine()])}>＋ صنف</button><span style={{ marginInlineStart: 12 }}>مجموع الفاتورة</span></td><td className="num">{fmt(total)} ₪</td><td></td></tr></tfoot>
      </table></div>
      <div className="frm">
        <label className="fld">{sale ? "المقبوض الآن ₪" : "المدفوع الآن ₪"}<input className="inp num" type="number" name="paid" min="0" max={total || undefined} step="any" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" /></label>
        {sale ? <label className="fld">طريقة القبض<select className="sel" name="method"><option value="cash">نقدي</option><option value="transfer">تحويل بنكي</option></select></label> : null}
        <div className="fld" style={{ justifyContent: "end" }}><b>{sale ? "الباقي على الزبون" : "الباقي للمورد"}: {fmt(Math.max(0, total - (Number(paid) || 0)))} ₪</b></div>
      </div>
      <Submit className="btn gold">✓ حفظ الفاتورة</Submit>
    </ActionForm>
  );
}

/** سند صرف مصاريف بأكثر من بند — كل بند حساب مصروف من دليل الحسابات. */
export function ExpenseVoucherForm({ accounts, todayStr }: { accounts: SOpt[]; todayStr: string }) {
  const [lines, setLines] = useState([{ account_id: "", amount: "", note: "" }]);
  const total = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const up = (i: number, p: Partial<(typeof lines)[number]>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  return (
    <ActionForm action={saveExpenseVoucher}>
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <div className="frm">
        <label className="fld">التاريخ<input className="inp" type="date" name="date" defaultValue={todayStr} required /></label>
        <label className="fld">الدفع من<select className="sel" name="method"><option value="cash">الصندوق (نقدي)</option><option value="transfer">البنك</option></select></label>
        <label className="fld full">البيان<input className="inp" name="description" required placeholder="مثال: مصاريف شهر كانون الأول" /></label>
      </div>
      <div className="tw"><table className="lines-t">
        <thead><tr><th style={{ minWidth: 280 }}>المصروف (من دليل الحسابات)</th><th>المبلغ ₪</th><th>ملاحظة</th><th></th></tr></thead>
        <tbody>{lines.map((l, i) => (
          <tr key={i}>
            <td><SearchSelect options={accounts} value={l.account_id} onChange={(id) => up(i, { account_id: id })} required placeholder="ابحث: كهرباء، إيجار، 5203…" /></td>
            <td><input className="inp num" type="number" min="0.01" step="any" value={l.amount} onChange={(e) => up(i, { amount: e.target.value })} required style={{ width: 120 }} /></td>
            <td><input className="inp" value={l.note} onChange={(e) => up(i, { note: e.target.value })} /></td>
            <td>{lines.length > 1 ? <button type="button" className="btn sm dng" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button> : null}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr style={{ fontWeight: 700 }}><td><button type="button" className="btn sm" onClick={() => setLines([...lines, { account_id: "", amount: "", note: "" }])}>＋ مصروف</button></td><td className="num">{fmt(total)} ₪</td><td colSpan={2}></td></tr></tfoot>
      </table></div>
      <span className="sub" style={{ textAlign: "start" }}>اسم المصروف بييجي من دليل الحسابات. إذا بدك مصروف مش موجود، ضيفه بدليل الحسابات تحت «المصاريف الإدارية والعمومية».</span>
      <Submit className="btn gold">✓ حفظ سند المصاريف</Submit>
    </ActionForm>
  );
}
