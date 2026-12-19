import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { ModalButton } from "@/components/modal";
import { Empty, PageHead, StageTag, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { LOCATIONS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addSupportNote } from "../actions";

/** لوحة الطلبيات للدعم الفني: مرحلة كل طلبية ومكانها بدون أسعار ولا تفاصيل شغل، مع ملاحظة بتوصل للمدير. */
export default async function SupportBoard({ searchParams }: { searchParams: Promise<{ q?: string; v?: string }> }) {
  const me = await requireModule("support");
  const sp = await searchParams;
  const v = sp.v === "done" ? "done" : sp.v === "all" ? "all" : "live";
  const sb = await db();
  const cols = "id, code, statement, order_date, due_date, delivery_appt, delivered_at, warranty_until, stage, location, on_hold, hold_reason, cust_name, dealer_ref, end_name, end_phone, end_city, late, notes_unseen";
  let q = sb.from("kh_orders_v").select(cols).eq("cancelled", false).order("order_date", { ascending: false }).limit(400);
  if (v === "live") q = q.neq("location", "delivered");
  if (v === "done") q = q.eq("location", "delivered");
  if (sp.q) { const t = sp.q.replace(/[%,()]/g, ""); q = q.or(`code.ilike.%${t}%,dealer_ref.ilike.%${t}%,end_name.ilike.%${t}%,end_phone.ilike.%${t}%,cust_name.ilike.%${t}%,statement.ilike.%${t}%`); }
  const { data } = await q;
  const rows = data ?? [];
  const ed = canEdit(me, "support");
  const t = today();
  return (
    <>
      <PageHead title="لوحة الطلبيات" sub="إذا اتصل زبون يسأل عن طلبيته: ابحث باسمه أو رقمه أو رمز الطلبية وشوف وين وصلت. بتقدر تضيف ملاحظة على الطلبية بتوصل للمدير." />
      <SubNav items={[
        { href: "/support/board", label: "الطلبيات الشغالة", on: v === "live" },
        { href: "/support/board?v=done", label: "انسلّمت للزبون", on: v === "done" },
        { href: "/support/board?v=all", label: "الكل", on: v === "all" },
      ]} />
      <div className="card">
        <form method="get" className="filters">
          {v !== "live" ? <input type="hidden" name="v" value={v} /> : null}
          <label className="fld" style={{ flex: 1, minWidth: 240 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="اسم الزبون، رقم هاتفه، رمز الطلبية أو رمز التاجر" autoFocus /></label>
          <button className="btn">بحث</button>
          {sp.q ? <Link href={`/support/board${v !== "live" ? `?v=${v}` : ""}`} className="btn">مسح</Link> : null}
        </form>
        {rows.length === 0 ? <Empty>ما في طلبيات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>الزبون</th><th>الوسيط</th><th>البيان</th><th>المرحلة</th><th>مكانها</th><th>موعد التسليم</th><th>الكفالة</th><th></th></tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.id}>
                <td><b className="num">{o.code}</b>{o.dealer_ref ? <div className="sub num">التاجر: {o.dealer_ref}</div> : null}</td>
                <td>{o.end_name ?? "—"}{o.end_phone ? <div className="sub num"><a href={`tel:${o.end_phone}`}>{o.end_phone}</a></div> : null}{o.end_city ? <div className="sub">{o.end_city}</div> : null}</td>
                <td>{o.cust_name ?? "—"}</td>
                <td>{o.statement}</td>
                <td><StageTag stage={o.stage} />{o.on_hold && o.hold_reason ? <div className="sub">{o.hold_reason}</div> : null}{o.late ? <div><Tag tone="er">متأخرة</Tag></div> : null}</td>
                <td><Tag tone={LOCATIONS[o.location]?.tone ?? "mu"}>{LOCATIONS[o.location]?.label ?? "—"}</Tag></td>
                <td className="num">{o.delivered_at ? `انسلّمت ${dshow(o.delivered_at)}` : dshow(o.delivery_appt ?? o.due_date)}</td>
                <td>{o.warranty_until ? (o.warranty_until >= t ? <Tag tone="ok">لـ {dshow(o.warranty_until)}</Tag> : <Tag tone="er">انتهت</Tag>) : "—"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <span className="acts">
                    {ed ? (
                      <ModalButton label="📝 ملاحظة للمدير" title={`ملاحظة على الطلبية ${o.code}`}>
                        <span className="sub" style={{ textAlign: "start" }}>{o.statement} — {o.end_name ?? o.cust_name ?? ""}</span>
                        <ActionForm action={addSupportNote} resetOnOk>
                          <input type="hidden" name="order_id" value={o.id} />
                          <label className="fld">الملاحظة<textarea name="body" required placeholder="مثال: الزبون اتصل وبسأل عن موعد التوصيل، بده يكون بعد الساعة 4" /></label>
                          <Submit>إرسال للمدير</Submit>
                        </ActionForm>
                      </ModalButton>
                    ) : null}
                    {ed ? <Link href={`/support?v=new&order=${o.id}`} className="btn sm">🎧 طلبية دعم</Link> : null}
                    {o.notes_unseen ? <Tag tone="wn">{o.notes_unseen} ملاحظة ما انشافت</Tag> : null}
                  </span>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
