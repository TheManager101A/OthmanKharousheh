import Link from "next/link";
import { Empty, PrioTag, Tag, TicketTag } from "@/components/ui";
import { dtshow, ono } from "@/lib/format";
import { TICKET_CATS, WARRANTY } from "@/lib/meta";

export type TicketRow = {
  id: string; no: number; title: string; category: string; priority: string; status: string; created_at: string; updated_at: string; item: string | null; in_warranty: string | null;
  kh_customers: { name: string; phone: string | null } | null; kh_orders: { code: string | null; end_name: string | null; end_phone: string | null } | null; ext: boolean; ext_name: string | null; ext_phone: string | null; ext_order_ref: string | null; assigned_to: string | null;
};
export const TICKET_SELECT = "id, no, title, category, priority, status, created_at, updated_at, item, in_warranty, kh_customers(name, phone), kh_orders(code, dealer_ref, end_name, end_phone), assigned_to, ext, ext_name, ext_phone, ext_order_ref";

export function TicketsTable({ rows, staff }: { rows: TicketRow[]; staff: Record<string, string> }) {
  if (!rows.length) return <Empty>لا توجد طلبيات دعم فني</Empty>;
  return (
    <div className="tw"><table>
      <thead><tr><th>#</th><th>المشكلة</th><th>الزبون</th><th>الطلبية</th><th>الكفالة</th><th>النوع</th><th>الأولوية</th><th>الحالة</th><th>المسؤول</th><th>آخر تحديث</th></tr></thead>
      <tbody>{rows.map((t) => (
        <tr key={t.id}>
          <td className="num"><Link href={`/support/${t.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{t.no}</Link></td>
          <td><Link href={`/support/${t.id}`}><b>{t.title}</b></Link>{t.item ? <div className="sub">{t.item}</div> : null}</td>
          <td>{t.ext ? t.ext_name : t.kh_orders?.end_name ?? t.kh_customers?.name ?? "—"}<div className="sub num" style={{ textAlign: "start" }}>{t.ext ? t.ext_phone : t.kh_orders?.end_phone ?? t.kh_customers?.phone ?? ""}</div></td>
          <td className="num">{t.ext ? <span className="tag t-wn">مش بالنظام{t.ext_order_ref ? ` · ${t.ext_order_ref}` : ""}</span> : ono(t.kh_orders)}</td>
          <td>{t.in_warranty ? <Tag tone={WARRANTY[t.in_warranty].tone}>{WARRANTY[t.in_warranty].label}</Tag> : "—"}</td>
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
