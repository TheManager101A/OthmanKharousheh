import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton, PrintButton } from "@/components/forms";
import { Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { CHQ_STATUS, VOUCHER_KINDS } from "@/lib/accounting";
import { company } from "@/lib/data";
import { dshow, dtshow, fmt } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { deleteVoucher } from "../../acc-actions";

export default async function VoucherView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: j }, co] = await Promise.all([
    sb.from("kh_journal").select("*, kh_journal_lines(id, debit, credit, note, sort, kh_accounts(id, code, name))").eq("id", id).maybeSingle(),
    company(),
  ]);
  if (!j) notFound();
  const { data: chqs } = await sb.from("kh_cheques").select("id, dir, cheque_no, bank, due_date, amount, status").eq("journal_id", id);
  const { data: mv } = j.ref_table === "cheque_move" ? await sb.from("kh_cheque_moves").select("cheque_id").eq("id", j.ref_id).maybeSingle() : { data: null };
  const lines = ((j.kh_journal_lines ?? []) as { id: string; debit: number; credit: number; note: string | null; sort: number; kh_accounts: { id: string; code: string; name: string } }[]).sort((a, b) => a.sort - b.sort);
  const td = lines.reduce((s, l) => s + Number(l.debit), 0), tc = lines.reduce((s, l) => s + Number(l.credit), 0);
  const ref = j.ref_table === "payment" || j.ref_table === "cheque_clear" ? `/finance/payments/${j.ref_id}` : j.ref_table === "order" ? `/orders/${j.ref_id}` : j.ref_table === "purchase" ? `/finance/purchases/${j.ref_id}` : j.ref_table === "expense" ? `/finance/expenses/${j.ref_id}` : j.ref_table === "sale_inv" ? `/finance/invoices/sale/${j.ref_id}` : mv ? `/finance/cheques/${mv.cheque_id}` : null;
  return (
    <>
      {(await searchParams).created ? <div className="msg-ok noprint">✓ انحفظ السند</div> : null}
      <div className="fl noprint" style={{ marginBottom: 12 }}>
        <Link href="/finance/vouchers" className="btn">→ السندات</Link>
        <PrintButton label="🖨 طباعة" />
        {ref ? <Link href={ref} className="btn">العملية الأصلية</Link> : null}
        {!j.auto && canAppr(me, "fin") && !(chqs ?? []).length ? <form action={deleteVoucher}><input type="hidden" name="id" value={j.id} /><ConfirmButton message="حذف السند نهائياً؟">حذف السند</ConfirmButton></form> : null}
      </div>
      <div className="sheet" style={{ maxWidth: 860 }}>
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 10 }}>
          <div><b style={{ fontSize: 17 }}>{co.name}</b><div className="sub">{co.phone ?? ""}</div></div>
          <div style={{ textAlign: "end" }}><b style={{ fontSize: 18 }}>{j.ref_table === "cheque_move" ? "سند قيد — حركة شيك" : j.kind === "payment" ? "سند صرف" : VOUCHER_KINDS[j.kind] ?? j.kind}</b><div className="num">رقم {j.no} · {dshow(j.entry_date)}</div>{j.auto ? <Tag tone="mu">تلقائي من النظام</Tag> : null}</div>
        </div>
        <p style={{ margin: "12px 0" }}><b>البيان:</b> {j.description ?? "—"}</p>
        <table>
          <thead><tr><th>رمز الحساب</th><th>اسم الحساب</th><th>مدين</th><th>دائن</th><th>البيان</th></tr></thead>
          <tbody>{lines.map((l) => (
            <tr key={l.id}><td className="num">{l.kh_accounts.code}</td><td><Link href={`/finance/ledger?r=statement&acc=${l.kh_accounts.id}`}>{l.kh_accounts.name}</Link></td>
              <td className="num">{Number(l.debit) ? fmt(l.debit) : ""}</td><td className="num">{Number(l.credit) ? fmt(l.credit) : ""}</td><td className="sub">{l.note ?? ""}</td></tr>
          ))}</tbody>
          <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={2}>المجموع</td><td className="num">{fmt(td)}</td><td className="num">{fmt(tc)}</td><td></td></tr></tfoot>
        </table>
        {(chqs ?? []).length ? (
          <>
            <p style={{ margin: "12px 0 6px" }}><b>الشيكات بهالسند:</b></p>
            <table>
              <thead><tr><th>رقم الشيك</th><th>البنك</th><th>الاستحقاق</th><th>المبلغ</th><th>الحالة</th></tr></thead>
              <tbody>{(chqs ?? []).map((c) => <tr key={c.id}><td className="num"><Link href={`/finance/cheques/${c.id}`}>{c.cheque_no ?? "—"}</Link></td><td>{c.bank ?? ""}</td><td className="num">{dshow(c.due_date)}</td><td className="num">{fmt(c.amount)}</td><td>{CHQ_STATUS[c.status]?.label ?? c.status}</td></tr>)}</tbody>
            </table>
          </>
        ) : null}
        <div className="rowb" style={{ marginTop: 36 }}><span>المحاسب: {j.created_by ?? "____________"}</span><span className="sub">{dtshow(j.created_at)}</span><span>المدير: ____________</span></div>
      </div>
    </>
  );
}
