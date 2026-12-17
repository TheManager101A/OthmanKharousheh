import Link from "next/link";
import { TicketForm } from "@/components/ticket-form";
import { TICKET_SELECT, TicketsTable, type TicketRow } from "@/components/tickets-table";
import { Kpi, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { today } from "@/lib/format";
import { roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

const VIEWS: [string, string][] = [["open", "المفتوحة"], ["done", "تمت معالجتها"], ["mine", "المسندة لي"], ["all", "الكل"]];

export default async function Support({ searchParams }: { searchParams: Promise<{ v?: string; order?: string; customer?: string; q?: string }> }) {
  const me = await requireModule("support");
  const sp = await searchParams;
  const v = VIEWS.some(([k]) => k === sp.v) ? sp.v! : "open";
  const sb = await db();
  let q = sb.from("kh_tickets").select(TICKET_SELECT).order("created_at", { ascending: false }).limit(500);
  if (v === "open") q = q.in("status", ["new", "in_progress", "waiting"]);
  if (v === "done") q = q.in("status", ["resolved", "closed"]);
  if (v === "mine") q = q.eq("assigned_to", me.id);
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%,]/g, "")}%`);
  const ed = canEdit(me, "support");
  const [{ data }, staff, counts, c, o] = await Promise.all([
    q, staffDirectory(),
    sb.from("kh_tickets").select("status, in_warranty"),
    ed ? sb.from("kh_customers").select("id, name, phone").order("name").limit(3000) : Promise.resolve({ data: [] as { id: string; name: string; phone: string | null }[] }),
    ed ? sb.from("kh_orders_v").select("id, code, statement, customer_id, delivered_at, warranty_until").eq("cancelled", false).order("no", { ascending: false }).limit(2000) : Promise.resolve({ data: [] as { id: string; code: string; statement: string | null; customer_id: string | null; delivered_at: string | null; warranty_until: string | null }[] }),
  ]);
  const all = counts.data ?? [];
  const open = all.filter((x) => ["new", "in_progress", "waiting"].includes(x.status));
  return (
    <>
      <PageHead title="الدعم الفني والكفالة" sub="موظف الدعم بيسجّل مشكلة الزبون وتفاصيلها، والسيستم بيحدد لحاله إذا الطلبية ضمن فترة الكفالة (سنة من تاريخ التسليم للزبون). بعدها بتتابعها لحد ما تنحل." />
      {ed ? (
        <div className="card" style={{ borderColor: "var(--br)" }}>
          <h2>＋ طلبية دعم فني جديدة</h2>
          <TicketForm
            customers={(c.data ?? []).map((x) => ({ id: x.id, label: `${x.name}${x.phone ? ` · ${x.phone}` : ""}` }))}
            orders={(o.data ?? []).map((x) => ({ id: x.id, label: `${x.code} — ${x.statement ?? ""}`, customer_id: x.customer_id, delivered_at: x.delivered_at, warranty_until: x.warranty_until }))}
            staff={staff.map((s) => ({ id: s.id, label: `${s.full_name} — ${roleLabel(s.role)}` }))} meId={me.id} todayStr={today()} initOrder={sp.order} initCustomer={sp.customer}
          />
        </div>
      ) : null}
      <div className="kpis">
        <Kpi label="مفتوحة" value={open.length} alert={open.length > 0} />
        <Kpi label="تمت معالجتها" value={all.length - open.length} />
        <Kpi label="ضمن الكفالة" value={all.filter((x) => x.in_warranty === "yes").length} />
        <Kpi label="خارج الكفالة" value={all.filter((x) => x.in_warranty === "no").length} />
      </div>
      <div className="card">
        <div className="fl">
          {VIEWS.map(([k, l]) => <Link key={k} href={`/support?v=${k}`} className={`pill${v === k ? " on" : ""}`}>{l}</Link>)}
          <form method="get" className="fl" style={{ flex: 1 }}><input type="hidden" name="v" value={v} /><input className="inp" style={{ flex: 1 }} name="q" defaultValue={sp.q} placeholder="بحث بالمشكلة…" /><button className="btn sm">بحث</button></form>
        </div>
        <TicketsTable rows={(data ?? []) as unknown as TicketRow[]} staff={Object.fromEntries(staff.map((s) => [s.id, s.full_name]))} />
      </div>
    </>
  );
}
