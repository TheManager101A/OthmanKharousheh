import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { InvoiceSheet } from "@/components/invoice-sheet";
import { db } from "@/lib/supabase/server";

/** فاتورة مبيعات بالأصناف — قابلة للطباعة. */
export default async function SaleInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireModule("fin");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const [{ data: s }, { data: lines }, co] = await Promise.all([
    sb.from("kh_sales").select("*, kh_customers(name, phone, city, address)").eq("id", id).maybeSingle(),
    sb.from("kh_sale_lines").select("*").eq("sale_id", id).order("sort"),
    company(),
  ]);
  if (!s) notFound();
  const c = s.kh_customers as { name: string; phone: string | null; city: string | null; address: string | null } | null;
  return (
    <>
      <div className="noprint fl" style={{ marginBottom: 12 }}>
        <Link href="/finance/invoices?v=sales" className="btn">→ فواتير المبيعات</Link><PrintButton />
        {sp.created ? <div className="msg-ok">انحفظت الفاتورة وانعمل قيدها ✓</div> : null}
      </div>
      <InvoiceSheet title="فاتورة مبيعات" no={s.no} date={s.sold_on} co={co} party={c ? `${c.name}${c.phone ? ` · ${c.phone}` : ""}${c.city ? ` · ${c.city}` : ""}` : "زبون نقدي"} partyLabel="الزبون"
        lines={(lines ?? []).map((l) => ({ d: l.description, q: Number(l.qty), u: l.unit, p: Number(l.price) }))} total={Number(s.amount)} paid={Number(s.paid)} note={s.notes} />
    </>
  );
}
