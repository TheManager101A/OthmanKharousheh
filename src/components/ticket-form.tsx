"use client";

import { useState } from "react";
import { createTicket } from "@/app/(app)/support/actions";
import { ActionForm, Submit } from "@/components/forms";
import { DrawingPad } from "@/components/drawing-pad";
import { RichEditor } from "@/components/rich-editor";
import { PRIORITY, TICKET_CATS } from "@/lib/meta";

type O = { id: string; label: string; delivered_at: string | null; warranty_until: string | null; end_name: string | null; end_phone: string | null };

const addYear = (d: string) => { const x = new Date(d + "T12:00:00Z"); x.setUTCFullYear(x.getUTCFullYear() + 1); return x.toISOString().slice(0, 10); };

/** New support request — for an order in the system, or for an order that isn't in the system (old or from outside). Warranty = one year from delivery. */
export function TicketForm({ orders, staff, meId, todayStr, initOrder }: {
  orders: O[]; staff: { id: string; label: string }[]; meId: string; todayStr: string; initOrder?: string;
}) {
  const [mode, setMode] = useState<"sys" | "ext">("sys");
  const [ord, setOrd] = useState(initOrder ?? "");
  const [q, setQ] = useState("");
  const [extDate, setExtDate] = useState("");
  const [money, setMoney] = useState<"none" | "collect" | "pay">("none");
  const o = orders.find((x) => x.id === ord);
  const list = q.trim() ? orders.filter((x) => `${x.label} ${x.end_name ?? ""} ${x.end_phone ?? ""}`.includes(q.trim())) : orders;
  const w = mode === "sys"
    ? (!o ? null : !o.delivered_at ? { t: "الطلبية لسا ما انسلّمت للزبون — الكفالة بتبلش من يوم التسليم", c: "msg-er" } : o.warranty_until! >= todayStr ? { t: `✓ ضمن فترة الكفالة — سارية حتى ${o.warranty_until} (تسليم ${o.delivered_at})`, c: "msg-ok" } : { t: `✕ انتهت الكفالة بتاريخ ${o.warranty_until} (تسليم ${o.delivered_at})`, c: "msg-er" })
    : (!extDate ? { t: "إذا بتعرف تاريخ التسليم، اكتبه عشان يتحدد إذا الطلبية ضمن الكفالة", c: "sub" } : addYear(extDate) >= todayStr ? { t: `✓ ضمن فترة الكفالة — سارية حتى ${addYear(extDate)}`, c: "msg-ok" } : { t: `✕ انتهت الكفالة بتاريخ ${addYear(extDate)}`, c: "msg-er" });
  return (
    <ActionForm action={createTicket}>
      <input type="hidden" name="mode" value={mode} />
      <div className="card">
        <div className="hd"><h2>1 · الطلبية والزبون</h2>
          <div className="seg" role="radiogroup">
            <button type="button" className={`seg-b l-v${mode === "sys" ? " on" : ""}`} onClick={() => setMode("sys")}>طلبية مسجّلة بالنظام</button>
            <button type="button" className={`seg-b l-e${mode === "ext" ? " on" : ""}`} onClick={() => setMode("ext")}>طلبية مش موجودة بالنظام (زبون جديد)</button>
          </div>
        </div>
        {mode === "sys" ? (
          <div className="frm">
            <label className="fld">بحث عن الطلبية<input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="رمز الطلبية، اسم الزبون أو رقمه" /></label>
            <label className="fld" style={{ gridColumn: "span 2" }}>الطلبية<select className="sel" name="order_id" value={ord} onChange={(e) => setOrd(e.target.value)} required>
              <option value="">— اختار الطلبية —</option>{list.map((x) => <option key={x.id} value={x.id}>{x.label}{x.end_name ? ` — ${x.end_name}` : ""}{x.end_phone ? ` · ${x.end_phone}` : ""}</option>)}</select></label>
            {o?.end_name ? <div className="full sub" style={{ textAlign: "start" }}>الزبون: <b>{o.end_name}</b>{o.end_phone ? ` · ${o.end_phone}` : ""}</div> : null}
          </div>
        ) : (
          <div className="frm">
            <label className="fld">اسم الزبون<input className="inp" name="ext_name" required /></label>
            <label className="fld">رقم الهاتف<input className="inp" name="ext_phone" dir="ltr" required /></label>
            <label className="fld">المدينة<input className="inp" name="ext_city" /></label>
            <label className="fld">العنوان<input className="inp" name="ext_address" /></label>
            <label className="fld">رقم الطلبية (إذا معروف)<input className="inp" name="ext_order_ref" dir="ltr" placeholder="رقم قديم، فاتورة، أو رقم المصدر" /></label>
            <label className="fld">تاريخ التسليم للزبون<input className="inp" type="date" name="ext_delivered" value={extDate} onChange={(e) => setExtDate(e.target.value)} max={todayStr} /></label>
            <label className="fld full">بيان الطلبية<input className="inp" name="ext_statement" placeholder="مثال: طقم كنب زاوية رمادي" /></label>
          </div>
        )}
      </div>
      <div className="card">
        <h2>2 · المشكلة</h2>
        <div className="frm">
          <label className="fld full">المشكلة باختصار<input className="inp" name="title" required placeholder="مثال: خدش في باب الخزانة بعد التركيب" /></label>
          <label className="fld">القطعة / الطقم<input className="inp" name="item" placeholder="مثال: كنبة 3 مقاعد من طقم الصالون" /></label>
          <label className="fld">نوع المشكلة<select className="sel" name="category">{Object.entries(TICKET_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="fld">الأولوية<select className="sel" name="priority">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        </div>
        <div className="fld">📝 تفاصيل المشكلة والملاحظات
          <RichEditor name="details" placeholder="شو صار بالضبط، شو طلب الزبون، القياسات، الصور اللي وصلت…" />
          <DrawingPad name="drawing" />
        </div>
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>3 · الكفالة والمبلغ</h2>
          {w ? <div className={w.c} style={w.c === "sub" ? { textAlign: "start" } : undefined}>{w.t}</div> : null}
          <div className="frm">
            <label className="fld">الكفالة<select className="sel" name="warranty"><option value="auto">حسب تاريخ التسليم (تلقائي)</option><option value="yes">داخل الكفالة</option><option value="no">خارج الكفالة</option></select></label>
            <label className="fld">في قبض أو دفع؟<select className="sel" name="money_kind" value={money} onChange={(e) => setMoney(e.target.value as "none" | "collect" | "pay")}><option value="none">لا قبض ولا دفع</option><option value="collect">قبض من الزبون</option><option value="pay">دفع (على الشركة)</option></select></label>
            {money !== "none" ? <>
              <label className="fld">القيمة ₪<input className="inp num" type="number" name="money_amount" min="0.01" step="any" required /></label>
              <label className="fld">ملاحظة المبلغ<input className="inp" name="money_note" placeholder={money === "collect" ? "مثال: أجرة تصليح خارج الكفالة" : "مثال: قطعة بديلة"} /></label>
            </> : null}
          </div>
          {money !== "none" ? <span className="sub" style={{ textAlign: "start" }}>المبلغ بينقيّد بالمحاسبة لحاله ({money === "collect" ? "سند قبض — إيرادات الصيانة" : "سند دفع — مصروف صيانة"}).</span> : null}
        </div>
        <div className="card">
          <h2>4 · المتابعة</h2>
          <label className="fld">المسؤول عن المتابعة<select className="sel" name="assigned_to" defaultValue={meId}>{staff.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
        </div>
      </div>
      <div className="acts"><Submit className="btn gold">✓ فتح طلبية الدعم الفني</Submit></div>
    </ActionForm>
  );
}
