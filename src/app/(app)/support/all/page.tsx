import { TICKET_SELECT, TicketsTable, type TicketRow } from "@/components/tickets-table";
import { Opts, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { TICKET_CATS, TICKET_STATUS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function AllTickets({ searchParams }: { searchParams: Promise<{ st?: string; cat?: string; q?: string }> }) {
  await requireModule("support");
  const sp = await searchParams;
  const sb = await db();
  let q = sb.from("kh_tickets").select(TICKET_SELECT).order("created_at", { ascending: false }).limit(500);
  if (sp.st) q = q.eq("status", sp.st);
  if (sp.cat) q = q.eq("category", sp.cat);
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%,]/g, "")}%`);
  const [{ data }, staff] = await Promise.all([q, staffDirectory()]);
  return (
    <>
      <PageHead title="كل التذاكر" />
      <form className="card fl" method="get">
        <input className="inp" style={{ flex: 1 }} name="q" defaultValue={sp.q} placeholder="بحث في العنوان…" />
        <select className="sel" name="st" defaultValue={sp.st ?? ""}><Opts empty="الحالة: الكل" list={Object.entries(TICKET_STATUS).map(([k, v]) => [k, v.label])} /></select>
        <select className="sel" name="cat" defaultValue={sp.cat ?? ""}><Opts empty="النوع: الكل" list={Object.entries(TICKET_CATS)} /></select>
        <button className="btn">تصفية</button>
      </form>
      <div className="card"><TicketsTable rows={(data ?? []) as unknown as TicketRow[]} staff={Object.fromEntries(staff.map((s) => [s.id, s.full_name]))} /></div>
    </>
  );
}
