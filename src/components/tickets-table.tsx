import Link from "next/link";
import { Empty, PrioTag, TicketTag } from "@/components/ui";
import { dtshow } from "@/lib/format";
import { TICKET_CATS } from "@/lib/meta";

export type TicketRow = {
  id: string; no: number; title: string; category: string; priority: string; status: string; created_at: string; updated_at: string;
  kh_customers: { name: string; phone: string | null } | null; kh_orders: { code: string | null } | null; assigned_to: string | null;
};
export const TICKET_SELECT = "id, no, title, category, priority, status, created_at, updated_at, kh_customers(name, phone), kh_orders(code), assigned_to";

export function TicketsTable({ rows, staff }: { rows: TicketRow[]; staff: Record<string, string> }) {
  if (!rows.length) return <Empty>لا توجد تذاكر</Empty>;
  return (
    <div className="tw"><table>
      <thead><tr><th>#</th><th>المشكلة</th><th>الزبون</th><th>الطلبية</th><th>النوع</th><th>الأولوية</th><th>الحالة</th><th>المسؤول</th><th>آخر تحديث</th></tr></thead>
      <tbody>{rows.map((t) => (
        <tr key={t.id}>
          <td className="num"><Link href={`/support/${t.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{t.no}</Link></td>
          <td><Link href={`/support/${t.id}`}><b>{t.title}</b></Link></td>
          <td>{t.kh_customers?.name ?? "—"}<div className="sub num" style={{ textAlign: "start" }}>{t.kh_customers?.phone ?? ""}</div></td>
          <td className="num">{t.kh_orders?.code ?? "—"}</td>
          <td>{TICKET_CATS[t.category]}</td>
          <td><PrioTag p={t.priority} /></td>
          <td><TicketTag s={t.status} /></td>
          <td>{(t.assigned_to && staff[t.assigned_to]) || "—"}</td>
          <td className="num sub">{dtshow(t.updated_at)}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}
