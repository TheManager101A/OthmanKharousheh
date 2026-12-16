import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Opts, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { PRIORITY, roleLabel, TICKET_CATS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { createTicket } from "../actions";

export default async function NewTicket({ searchParams }: { searchParams: Promise<{ order?: string; customer?: string }> }) {
  const me = await requireModule("support");
  if (!canEdit(me, "support")) redirect("/support");
  const sp = await searchParams;
  const sb = await db();
  const [c, o, staff] = await Promise.all([
    sb.from("kh_customers").select("id, name, phone").order("name").limit(3000),
    sb.from("kh_orders_v").select("id, code, statement, cust_name, customer_id").order("no", { ascending: false }).limit(1000),
    staffDirectory(),
  ]);
  const order = sp.order ? (o.data ?? []).find((x) => x.id === sp.order) : null;
  return (
    <>
      <PageHead title="تذكرة دعم جديدة" sub="سجّل المشكلة كما وصفها الزبون، اربطها بالطلبية إن وجدت، وحدّد المسؤول عن متابعتها." />
      <div className="card" style={{ maxWidth: 820 }}>
        <ActionForm action={createTicket}>
          <div className="frm">
            <label className="fld full">عنوان المشكلة<input className="inp" name="title" required placeholder="مثال: خدش في باب الخزانة بعد التركيب" /></label>
            <label className="fld">الزبون<select className="sel" name="customer_id" defaultValue={sp.customer ?? order?.customer_id ?? ""}><Opts empty="— (يؤخذ من الطلبية)" list={(c.data ?? []).map((x) => [x.id, `${x.name}${x.phone ? ` · ${x.phone}` : ""}`])} /></select></label>
            <label className="fld">الطلبية<select className="sel" name="order_id" defaultValue={sp.order ?? ""}><Opts empty="— بدون طلبية" list={(o.data ?? []).map((x) => [x.id, `${x.code} — ${x.statement ?? ""} — ${x.cust_name ?? ""}`])} /></select></label>
            <label className="fld">نوع المشكلة<select className="sel" name="category"><Opts list={Object.entries(TICKET_CATS)} /></select></label>
            <label className="fld">الأولوية<select className="sel" name="priority"><Opts list={Object.entries(PRIORITY).map(([k, v]) => [k, v.label])} /></select></label>
            <label className="fld">المسؤول عن المتابعة<select className="sel" name="assigned_to" defaultValue={me.id}><Opts list={staff.map((s) => [s.id, `${s.full_name} — ${roleLabel(s.role)}`])} /></select></label>
            <label className="fld full">وصف المشكلة<textarea name="description" style={{ minHeight: 110 }} /></label>
          </div>
          <Submit>فتح التذكرة</Submit>
        </ActionForm>
      </div>
    </>
  );
}
