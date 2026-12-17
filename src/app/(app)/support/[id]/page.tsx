import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Opts, PrioTag, Tag, TicketTag } from "@/components/ui";
import { canEdit, canView, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { dtshow } from "@/lib/format";
import { PRIORITY, roleLabel, TICKET_CATS, TICKET_STATUS, WARRANTY } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { updateTicket } from "../actions";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("support");
  const { id } = await params;
  const sb = await db();
  const { data: t } = await sb.from("kh_tickets").select("*, kh_customers(id, name, phone, city), kh_orders(id, code, statement, delivered_at)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: ups }, staff] = await Promise.all([
    sb.from("kh_ticket_updates").select("*").eq("ticket_id", id).order("created_at", { ascending: false }),
    staffDirectory(),
  ]);
  const name = (sid: string | null) => staff.find((s) => s.id === sid)?.full_name ?? "—";
  const cust = t.kh_customers as { id: string; name: string; phone: string | null; city: string | null } | null;
  const ord = t.kh_orders as { id: string; code: string; statement: string | null; delivered_at: string | null } | null;
  return (
    <>
      <div className="ph">
        <div><h1>#{t.no} · {t.title}</h1><p>طلبية دعم فني · {t.item ? `${t.item} · ` : ""}{TICKET_CATS[t.category]} · قُدّمت {dtshow(t.created_at)} · المسؤول: {name(t.assigned_to)}</p></div>
        <div className="acts">{t.in_warranty ? <Tag tone={WARRANTY[t.in_warranty].tone}>{WARRANTY[t.in_warranty].label}</Tag> : null}<PrioTag p={t.priority} /><TicketTag s={t.status} /><a href="/support" className="btn sm">رجوع</a></div>
      </div>
      <div className="grid g21">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          {t.description ? <div className="card"><h2>وصف المشكلة</h2><div style={{ whiteSpace: "pre-wrap" }}>{t.description}</div></div> : null}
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
            {cust ? (<>
              {canView(me, "customers") ? <Link href={`/customers/${cust.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{cust.name}</Link> : <b>{cust.name}</b>}
              <span className="num" style={{ textAlign: "start" }}>{cust.phone ?? ""}</span><span className="sub">{cust.city ?? ""}</span>
              {cust.phone ? <a className="btn sm" href={`tel:${cust.phone}`}>📞 اتصال</a> : null}
            </>) : <span className="sub">—</span>}
          </div>
          <div className="card">
            <h2>الطلبية</h2>
            {ord ? <><Link href={`/orders/${ord.id}`}><b className="num">{ord.code}</b> · {ord.statement}</Link><span className="sub">تاريخ التسليم: {ord.delivered_at ?? "لم تُسلّم"}</span></> : <span className="sub">غير مرتبطة بطلبية</span>}
          </div>
          {t.resolved_at ? <div className="card"><span className="sub">تم الحل في</span><b className="num">{dtshow(t.resolved_at)}</b></div> : null}
        </div>
      </div>
    </>
  );
}
