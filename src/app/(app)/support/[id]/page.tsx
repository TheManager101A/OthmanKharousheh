import { cleanRich } from "@/lib/rich";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Opts, PrioTag, Tag, TicketTag } from "@/components/ui";
import { canEdit, canView, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { dtshow, ono } from "@/lib/format";
import { PRIORITY, roleLabel, TICKET_CATS, TICKET_STATUS, WARRANTY } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { setTicketMoney, updateTicket } from "../actions";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("support");
  const { id } = await params;
  const sb = await db();
  const { data: t } = await sb.from("kh_tickets").select("*, kh_customers(id, name, phone, city), kh_orders(id, code, dealer_ref, statement, delivered_at, end_name, end_phone, end_city, end_address)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: ups }, staff] = await Promise.all([
    sb.from("kh_ticket_updates").select("*").eq("ticket_id", id).order("created_at", { ascending: false }),
    staffDirectory(),
  ]);
  const name = (sid: string | null) => staff.find((s) => s.id === sid)?.full_name ?? "—";
  const cust = t.kh_customers as { id: string; name: string; phone: string | null; city: string | null } | null;
  const ord = t.kh_orders as { id: string; code: string; statement: string | null; delivered_at: string | null; end_name: string | null; end_phone: string | null; end_city: string | null; end_address: string | null } | null;
  return (
    <>
      <div className="ph">
        <div><h1>#{t.no} · {t.title}</h1><p>طلبية دعم فني · {t.item ? `${t.item} · ` : ""}{TICKET_CATS[t.category]} · قُدّمت {dtshow(t.created_at)} · المسؤول: {name(t.assigned_to)}</p></div>
        <div className="acts">{t.in_warranty ? <Tag tone={WARRANTY[t.in_warranty].tone}>{WARRANTY[t.in_warranty].label}</Tag> : null}<PrioTag p={t.priority} /><TicketTag s={t.status} /><a href="/support" className="btn sm">رجوع</a></div>
      </div>
      <div className="grid g21">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          {t.description ? <div className="card"><h2>وصف المشكلة</h2><div style={{ whiteSpace: "pre-wrap" }}>{t.description}</div></div> : null}
          {t.details || t.drawing ? <div className="card"><h2>📝 تفاصيل المشكلة</h2>{t.details ? <div className="rich" dangerouslySetInnerHTML={{ __html: cleanRich(t.details) }} /> : null}{t.drawing ? <img src={t.drawing} alt="" className="drawing" /> : null}</div> : null}
          <div className="card">
            <h2>الكفالة والمبلغ</h2>
            <div className="rowb"><span>الكفالة</span>{t.in_warranty ? <Tag tone={WARRANTY[t.in_warranty].tone}>{WARRANTY[t.in_warranty].label}</Tag> : <span className="sub">غير محددة</span>}</div>
            <div className="rowb"><span>المبلغ</span><b>{t.money_kind === "collect" ? `قبض من الزبون: ${t.money_amount} ₪` : t.money_kind === "pay" ? `دفع على الشركة: ${t.money_amount} ₪` : "لا قبض ولا دفع"}</b></div>
            {t.money_note ? <span className="sub" style={{ textAlign: "start" }}>{t.money_note}</span> : null}
            {canEdit(me, "support") ? (
              <details className="box"><summary>تعديل الكفالة أو المبلغ</summary>
                <ActionForm action={setTicketMoney}>
                  <input type="hidden" name="id" value={id} />
                  <div className="frm">
                    <label className="fld">الكفالة<select className="sel" name="in_warranty" defaultValue={t.in_warranty ?? ""}><option value="">بدون تغيير</option><option value="yes">داخل الكفالة</option><option value="no">خارج الكفالة</option></select></label>
                    <label className="fld">قبض أو دفع<select className="sel" name="money_kind" defaultValue={t.money_kind}><option value="none">لا قبض ولا دفع</option><option value="collect">قبض من الزبون</option><option value="pay">دفع على الشركة</option></select></label>
                    <label className="fld">القيمة ₪<input className="inp num" type="number" name="money_amount" min="0" step="any" defaultValue={t.money_amount || ""} /></label>
                    <label className="fld">ملاحظة<input className="inp" name="money_note" defaultValue={t.money_note ?? ""} /></label>
                  </div>
                  <Submit>حفظ</Submit>
                </ActionForm>
              </details>
            ) : null}
          </div>
          {canEdit(me, "support") ? (
            <div className="card">
              <h2>شو صار؟ — تسجيل متابعة</h2>
              <ActionForm action={updateTicket} resetOnOk>
                <input type="hidden" name="id" value={id} />
                <textarea name="text" placeholder="مثال: اتصلت بالزبون، بعتنا النجار يوم الأحد للتصليح…" />
                <div className="frm">
                  <label className="fld">الحالة<select className="sel" name="status" defaultValue={t.status}><Opts list={Object.entries(TICKET_STATUS).map(([k, v]) => [k, v.label])} /></select></label>
                  <label className="fld">الأولوية<select className="sel" name="priority" defaultValue={t.priority}><Opts list={Object.entries(PRIORITY).map(([k, v]) => [k, v.label])} /></select></label>
                  <label className="fld">المسؤول<select className="sel" name="assigned_to" defaultValue={t.assigned_to ?? ""}><Opts empty="—" list={staff.map((s) => [s.id, `${s.full_name} — ${roleLabel(s.role)}`])} /></select></label>
                </div>
                <Submit>حفظ المتابعة</Submit>
              </ActionForm>
            </div>
          ) : null}
          <div className="card">
            <h2>سجل المتابعة</h2>
            <div className="timeline">
              {(ups ?? []).map((u) => <div key={u.id}><b>{u.staff_name}</b> <span className="sub num">{dtshow(u.created_at)}</span>{u.new_status ? <> <TicketTag s={u.new_status} /></> : null}<div>{u.text}</div></div>)}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <h2>الزبون</h2>
            {(() => {
              const name = t.ext ? t.ext_name : ord?.end_name ?? cust?.name;
              const phone = t.ext ? t.ext_phone : ord?.end_phone ?? cust?.phone;
              const place = t.ext ? [t.ext_city, t.ext_address] : [ord?.end_city ?? cust?.city, ord?.end_address];
              return name ? (<>
                <b>{name}</b>
                <span className="num" style={{ textAlign: "start" }}>{phone ?? ""}</span><span className="sub" style={{ textAlign: "start" }}>{place.filter(Boolean).join(" · ")}</span>
                {phone ? <a className="btn sm" href={`tel:${phone}`}>📞 اتصال</a> : null}
              </>) : <span className="sub">—</span>;
            })()}
          </div>
          <div className="card">
            <h2>الطلبية</h2>
            {t.ext ? (<>
              <span className="tag t-wn" style={{ alignSelf: "flex-start" }}>طلبية مش موجودة بالنظام</span>
              {t.ext_order_ref ? <span>رقم الطلبية: <b className="num">{t.ext_order_ref}</b></span> : null}
              {t.ext_statement ? <span>{t.ext_statement}</span> : null}
              <span className="sub" style={{ textAlign: "start" }}>تاريخ التسليم: {t.ext_delivered ?? "غير معروف"}</span>
            </>) : ord ? <>{canView(me, "orders") ? <Link href={`/orders/${ord.id}`}><b className="num">{ono(ord)}</b> · {ord.statement}</Link> : <span><b className="num">{ono(ord)}</b> · {ord.statement}</span>}<span className="sub">تاريخ التسليم: {ord.delivered_at ?? "لم تُسلّم"}</span></> : <span className="sub">غير مرتبطة بطلبية</span>}
          </div>
          {t.resolved_at ? <div className="card"><span className="sub">تم الحل في</span><b className="num">{dtshow(t.resolved_at)}</b></div> : null}
        </div>
      </div>
    </>
  );
}
