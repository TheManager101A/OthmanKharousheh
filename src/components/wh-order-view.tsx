import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { StageTag, Tag } from "@/components/ui";
import { sendOrderNote } from "@/app/(app)/orders/actions";
import type { OrderRow } from "@/lib/data";
import { dshow, ono } from "@/lib/format";
import { LOCATIONS } from "@/lib/meta";

/** صفحة الطلبية لأمين المخزن: بيانات بس، بدون أسعار وتفاصيل نجار/قصيص وسجل ملاحظات، مع خانة ملاحظة للدعم والمدير. */
export function WhOrderView({ o, options }: { o: OrderRow; options: { name: string; spec: string | null; qty: number }[] }) {
  const F = ({ l, v }: { l: string; v: React.ReactNode }) => <div className="fld">{l}<b style={{ color: "var(--tx)", fontWeight: 600 }}>{v ?? "—"}</b></div>;
  return (
    <>
      <div className="ph"><div><Link href="/orders" className="sub">→ الطلبيات</Link><h1 className="num" style={{ textAlign: "start" }}>{ono(o)}</h1><p>{o.statement}</p></div>
        <div className="acts"><StageTag stage={o.stage} /><Tag tone={LOCATIONS[o.location]?.tone ?? "mu"}>{LOCATIONS[o.location]?.label ?? "—"}</Tag></div></div>
      <div className="grid g2">
        <div className="card"><h2>الطلبية</h2>
          <div className="frm">
            <F l="البيان" v={o.statement} /><F l="عدد القطع" v={<span className="num">{o.qty}</span>} />
            <F l="تاريخ الطلبية" v={dshow(o.order_date)} /><F l="موعد التسليم" v={dshow(o.due_date)} />
            <F l="موعد التوصيل" v={dshow(o.delivery_appt)} /><F l="مستعجلة" v={o.urgent ? "نعم" : "لا"} />
            <F l="القماش" v={o.fabric_name} />
          </div>
          {options.length ? <div className="tw"><table><thead><tr><th>خيارات إضافية</th><th>الكمية</th><th>المواصفات</th></tr></thead>
            <tbody>{options.map((x, i) => <tr key={i}><td><b>{x.name}</b></td><td className="num">{x.qty}</td><td>{x.spec ?? "—"}</td></tr>)}</tbody></table></div> : null}
        </div>
        <div className="card"><h2>الزبون (التوصيل)</h2>
          <div className="frm">
            <F l="الاسم" v={o.end_name} /><F l="الهاتف" v={o.end_phone ? <a href={`tel:${o.end_phone}`} className="num">{o.end_phone}</a> : "—"} />
            <F l="العنوان" v={<span style={{ whiteSpace: "pre-wrap" }}>{[o.end_city, o.end_address].filter(Boolean).join("\n") || "—"}</span>} />
            <F l="الموقع" v={o.end_location && /^https?:/.test(o.end_location) ? <a href={o.end_location} target="_blank" rel="noopener" style={{ color: "var(--br)" }}>📍 فتح الموقع</a> : o.end_location} />
          </div>
          {o.delivery_notes ? <div style={{ background: "#f8ebd0", borderRadius: 10, padding: "8px 12px", whiteSpace: "pre-wrap" }}><b>🚚 ملاحظات التوصيل:</b> {o.delivery_notes}</div> : null}
        </div>
      </div>
      <div className="card" style={{ maxWidth: 760 }}>
        <h2>📝 ملاحظة للدعم الفني والمدير</h2>
        <ActionForm action={sendOrderNote} resetOnOk>
          <input type="hidden" name="id" value={o.id} />
          <label className="fld">الملاحظة<textarea name="body" required placeholder="مثال: القطعة الثانية وصلت فيها كسر بالرجل" /></label>
          <Submit>إرسال</Submit>
        </ActionForm>
      </div>
    </>
  );
}
