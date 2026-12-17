import { TicketForm } from "@/components/ticket-form";
import { TICKET_SELECT, TicketsTable, type TicketRow } from "@/components/tickets-table";
import { PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { today } from "@/lib/format";
import { roleLabel, SUPPORT_VIEWS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";


export default async function Support({ searchParams }: { searchParams: Promise<{ v?: string; order?: string; customer?: string; q?: string }> }) {
  const me = await requireModule("support");
  const sp = await searchParams;
  const ed = canEdit(me, "support");
  const v = sp.v === "new" && ed ? "new" : SUPPORT_VIEWS.some(([k]) => k === sp.v) ? sp.v! : (sp.order || sp.customer) && ed ? "new" : "open";
  const sb = await db();
  let q = sb.from("kh_tickets").select(TICKET_SELECT).order("created_at", { ascending: false }).limit(500);
  if (v === "open") q = q.in("status", ["new", "in_progress", "waiting"]);
  if (v === "done") q = q.in("status", ["resolved", "closed"]);
  if (v === "mine") q = q.eq("assigned_to", me.id);
  if (v === "inw") q = q.eq("in_warranty", "yes");
  if (v === "outw") q = q.eq("in_warranty", "no");
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%,]/g, "")}%`);
  const isNew = v === "new";
  const [{ data }, staff, c, o] = await Promise.all([
    isNew ? Promise.resolve({ data: [] }) : q, staffDirectory(),
    isNew ? sb.from("kh_customers").select("id, name, phone").order("name").limit(3000) : Promise.resolve({ data: [] as { id: string; name: string; phone: string | null }[] }),
    isNew ? sb.from("kh_orders_v").select("id, code, statement, customer_id, delivered_at, warranty_until").eq("cancelled", false).order("no", { ascending: false }).limit(2000) : Promise.resolve({ data: [] as { id: string; code: string; statement: string | null; customer_id: string | null; delivered_at: string | null; warranty_until: string | null }[] }),
  ]);
  const label = SUPPORT_VIEWS.find(([k]) => k === v)?.[1];
  return (
    <>
      <PageHead title="الدعم الفني والكفالة" sub="موظف الدعم بيسجّل مشكلة الزبون وتفاصيلها، والسيستم بيحدد لحاله إذا الطلبية ضمن فترة الكفالة (سنة من تاريخ التسليم للزبون). بعدها بتتابعها لحد ما تنحل." />
      {isNew ? (
        <div className="card" style={{ borderColor: "var(--br)" }}>
          <h2>＋ طلبية دعم فني جديدة</h2>
          <TicketForm
            customers={(c.data ?? []).map((x) => ({ id: x.id, label: `${x.name}${x.phone ? ` · ${x.phone}` : ""}` }))}
            orders={(o.data ?? []).map((x) => ({ id: x.id, label: `${x.code} — ${x.statement ?? ""}`, customer_id: x.customer_id, delivered_at: x.delivered_at, warranty_until: x.warranty_until }))}
            staff={staff.map((s) => ({ id: s.id, label: `${s.full_name} — ${roleLabel(s.role)}` }))} meId={me.id} todayStr={today()} initOrder={sp.order} initCustomer={sp.customer}
          />
        </div>
      ) : null}
      {isNew ? null : (
        <div className="card">
          <div className="fl" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>{label}</h2>
            <form method="get" className="fl" style={{ flex: 1 }}><input type="hidden" name="v" value={v} /><input className="inp" style={{ flex: 1 }} name="q" defaultValue={sp.q} placeholder="بحث بالمشكلة…" /><button className="btn sm">بحث</button></form>
          </div>
          <TicketsTable rows={(data ?? []) as unknown as TicketRow[]} staff={Object.fromEntries(staff.map((s) => [s.id, s.full_name]))} />
        </div>
      )}
    </>
  );
}
