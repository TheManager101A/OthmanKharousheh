import Link from "next/link";
import { notFound } from "next/navigation";
import { Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { CHQ_MOVES, CHQ_STATUS } from "@/lib/accounting";
import { dshow, dtshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** تفاصيل شيك وكل حركاته مع سند القيد لكل حركة. */
export default async function ChequePage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const { data: c } = await sb.from("kh_cheques").select("*, party:kh_accounts!kh_cheques_party_account_id_fkey(id, code, name), holder:kh_accounts!kh_cheques_holder_account_id_fkey(id, name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: moves }, { data: js }] = await Promise.all([
    sb.from("kh_cheque_moves").select("*").eq("cheque_id", id).order("created_at"),
    sb.from("kh_journal").select("id, no, ref_id").eq("ref_table", "cheque_move"),
  ]);
  const jmap = new Map((js ?? []).map((j) => [j.ref_id, j]));
  const st = CHQ_STATUS[c.status];
  const party = c.party as { id: string; code: string; name: string } | null;
  return (
    <>
      <PageHead title={`شيك ${c.dir === "in" ? "وارد" : "صادر"} رقم ${c.cheque_no ?? "—"}`} sub={`${c.bank ?? ""} · استحقاق ${dshow(c.due_date)}`}>
        <Link href={`/finance/cheques?d=${c.dir}`} className="btn">→ الشيكات</Link>
      </PageHead>
      <div className="grid g2">
        <div className="card">
          <div className="rowb"><span>المبلغ</span><b><Money v={c.amount} /></b></div>
          <div className="rowb"><span>الحالة</span><Tag tone={st?.tone ?? "mu"}>{st?.label ?? c.status}</Tag></div>
          <div className="rowb"><span>{c.dir === "in" ? "من حساب" : "لحساب"}</span>{party ? <Link href={`/finance/ledger?r=statement&acc=${party.id}`}>{party.code} — {party.name}</Link> : "—"}</div>
          {c.status === "endorsed" && (c.holder_name || c.holder) ? <div className="rowb"><span>مجيّر لـ</span><b>{c.holder_name ?? (c.holder as { name: string }).name}</b></div> : null}
          <div className="rowb"><span>تاريخ الاستلام/الإصدار</span><span className="num">{dshow(c.received_on)}</span></div>
          {c.journal_id ? <div className="rowb"><span>سند القبض/الصرف</span><Link href={`/finance/vouchers/${c.journal_id}`} className="btn sm">عرض السند</Link></div> : null}
          {c.payment_id ? <div className="rowb"><span>دفعة الزبون</span><Link href={`/finance/payments/${c.payment_id}`} className="btn sm">عرض الدفعة</Link></div> : null}
        </div>
        <div className="card">
          <h2>حركات الشيك</h2>
          {(moves ?? []).length === 0 ? <span className="sub">ما في حركات لسا — الشيك بحالته الأولى.</span> : (
            <div className="tw"><table>
              <thead><tr><th>التاريخ</th><th>الحركة</th><th>من ← إلى</th><th>ملاحظة</th><th>القيد</th></tr></thead>
              <tbody>{(moves ?? []).map((m) => {
                const j = jmap.get(m.id);
                return (
                  <tr key={m.id}><td className="num">{dshow(m.moved_on)}<div className="sub">{m.by_name} · {dtshow(m.created_at)}</div></td><td><b>{CHQ_MOVES[m.kind] ?? m.kind}</b></td>
                    <td className="sub">{m.kind === "due" ? `${dshow(m.old_due)} ← ${dshow(m.new_due)}` : `${CHQ_STATUS[m.from_status ?? ""]?.label ?? m.from_status ?? ""} ← ${CHQ_STATUS[m.to_status ?? ""]?.label ?? m.to_status ?? ""}`}</td>
                    <td className="sub">{m.note ?? ""}</td><td>{j ? <Link href={`/finance/vouchers/${j.id}`} className="btn sm num">قيد {j.no}</Link> : <span className="sub">—</span>}</td></tr>
                );
              })}</tbody>
            </table></div>
          )}
        </div>
      </div>
    </>
  );
}
