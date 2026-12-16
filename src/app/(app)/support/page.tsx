import Link from "next/link";
import { TICKET_SELECT, TicketsTable, type TicketRow } from "@/components/tickets-table";
import { Kpi, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export default async function OpenTickets({ searchParams }: { searchParams: Promise<{ mine?: string }> }) {
  const me = await requireModule("support");
  const { mine } = await searchParams;
  const sb = await db();
  let q = sb.from("kh_tickets").select(TICKET_SELECT).in("status", ["new", "in_progress", "waiting"]).order("priority", { ascending: false }).order("created_at");
  if (mine === "1") q = q.eq("assigned_to", me.id);
  const [{ data }, staff] = await Promise.all([q, staffDirectory()]);
  const rows = (data ?? []) as unknown as TicketRow[];
  const sm = Object.fromEntries(staff.map((s) => [s.id, s.full_name]));
  return (
    <>
      <PageHead title="التذاكر المفتوحة" sub="كل مشكلة بتوصل من زبون: موظف الدعم بيفتح تذكرة، بيربطها بالزبون والطلبية، وبيسجّل كل متابعة لحد ما تنحل.">
        <Link href={mine === "1" ? "/support" : "/support?mine=1"} className={`pill${mine === "1" ? " on" : ""}`}>المسندة لي</Link>
        {canEdit(me, "support") ? <Link href="/support/new" className="btn pri">＋ تذكرة جديدة</Link> : null}
      </PageHead>
      <div className="kpis">
        <Kpi label="جديدة" value={rows.filter((r) => r.status === "new").length} />
        <Kpi label="قيد المتابعة" value={rows.filter((r) => r.status === "in_progress").length} />
        <Kpi label="بانتظار الزبون/المنجرة" value={rows.filter((r) => r.status === "waiting").length} />
        <Kpi label="عاجلة" value={rows.filter((r) => r.priority === "u").length} alert={rows.some((r) => r.priority === "u")} />
      </div>
      <div className="card"><TicketsTable rows={rows} staff={sm} /></div>
    </>
  );
}
