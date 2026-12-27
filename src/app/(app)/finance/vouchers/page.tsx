import Link from "next/link";
import { VoucherForm } from "@/components/voucher-form";
import { Empty, Money, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { accBySys, accOptions, loadAccounts, VOUCHER_KINDS } from "@/lib/accounting";
import { VoucherProForm } from "@/components/fin-forms";
import { dshow, today } from "@/lib/format";
import { monthRange } from "@/lib/finance";
import { db } from "@/lib/supabase/server";

const LIST: [string, string][] = [["all", "كل السندات"], ["receipt", "سندات القبض"], ["payment", "سندات الصرف"], ["journal", "سندات القيد"], ["sale", "فواتير المبيعات"], ["purchase", "فواتير المشتريات"]];
const NEW: [string, string][] = [["new-receipt", "＋ سند قبض"], ["new-payment", "＋ سند صرف"], ["new-journal", "＋ سند قيد"]];

export default async function Vouchers({ searchParams }: { searchParams: Promise<{ v?: string; m?: string; q?: string; acc?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = (ed && NEW.some(([k]) => k === sp.v)) || LIST.some(([k]) => k === sp.v) ? sp.v! : "all";
  const nav = <SubNav items={[...LIST.map(([k, l]) => ({ href: `/finance/vouchers?v=${k}`, label: l, on: v === k })), ...(ed ? NEW.map(([k, l]) => ({ href: `/finance/vouchers?v=${k}`, label: l, on: v === k, add: true })) : [])]} />;
  if (v.startsWith("new-")) {
    const kind = v.slice(4) as "receipt" | "payment" | "journal";
    const all = await loadAccounts();
    const accounts = all.filter((a) => !a.is_group && a.active);
    const boxes = ["cash", "bank"].map((k) => accBySys(all, k)).filter(Boolean).map((a) => ({ id: a!.id, label: `${a!.code} — ${a!.name}` }));
    let portfolio: { id: string; label: string; amount: number }[] = [];
    if (kind === "payment") {
      const { data } = await (await db()).from("kh_cheques").select("id, cheque_no, bank, due_date, amount, status, kh_accounts!kh_cheques_party_account_id_fkey(name)").eq("dir", "in").in("status", ["portfolio", "returned"]).order("due_date");
      portfolio = (data ?? []).map((c) => ({ id: c.id, amount: Number(c.amount), label: `شيك ${c.cheque_no ?? "—"} · ${c.bank ?? ""} · ${dshow(c.due_date)} · ${Number(c.amount).toLocaleString("en-US")} ₪ — من ${(c.kh_accounts as unknown as { name: string } | null)?.name ?? "—"}${c.status === "returned" ? " (راجع من البنك)" : ""}` }));
    }
    return (
      <>
        <PageHead title={VOUCHER_KINDS[kind]} sub={kind === "journal" ? "قيد يومية بأكثر من حساب: لازم مجموع المدين يساوي مجموع الدائن." : kind === "receipt" ? "قبض من أي حساب: نقدي و/أو شيكات (رقم، بنك، استحقاق). الشيكات بتدخل محفظة الشيكات الواردة لحالها." : "صرف لأي حساب: نقدي، شيكات صادرة من عنا، أو تجيير شيكات واردة من المحفظة."} />
        {nav}
        <div className="card" style={{ maxWidth: 1000 }}>
          {kind === "journal"
            ? <VoucherForm kind={kind} accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name }))} boxes={boxes.map((b) => ({ id: b.id, code: "", name: b.label }))} todayStr={today()} />
            : <VoucherProForm kind={kind} parties={accOptions(all)} boxes={boxes} portfolio={portfolio} todayStr={today()} defaultParty={sp.acc} />}
        </div>
      </>
    );
  }
  const r = monthRange(sp.m);
  const sb = await db();
  let q = sb.from("kh_journal").select("id, no, kind, entry_date, description, auto, created_by, kh_journal_lines(debit)").gte("entry_date", r.from).lte("entry_date", r.to).order("entry_date", { ascending: false }).order("no", { ascending: false });
  if (v !== "all") q = q.eq("kind", v);
  if (sp.q) q = q.ilike("description", `%${sp.q.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  const rows = (data ?? []).map((j) => ({ ...j, amount: (j.kh_journal_lines as { debit: number }[]).reduce((s, l) => s + Number(l.debit), 0) }));
  return (
    <>
      <PageHead title="السندات والقيود" sub="كل حركة مالية بالنظام بتنكتب قيد محاسبي لحالها: المقبوضات سندات قبض، المصروفات سندات دفع، المشتريات والمبيعات فواتير. وبتقدر تضيف سندات يدوية." />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <input type="hidden" name="v" value={v} />
          <label className="fld">الشهر<input className="inp" type="month" name="m" defaultValue={r.month} /></label>
          <label className="fld" style={{ flex: 1, maxWidth: 360 }}>بحث بالبيان<input className="inp" name="q" defaultValue={sp.q} /></label>
        </form>
        {rows.length === 0 ? <Empty>ما في سندات بهالشهر</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>رقم</th><th>النوع</th><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>المصدر</th><th></th></tr></thead>
            <tbody>{rows.map((j) => (
              <tr key={j.id} className="clk"><td className="num"><b>{j.no}</b></td><td>{VOUCHER_KINDS[j.kind] ?? j.kind}</td><td className="num">{dshow(j.entry_date)}</td><td>{j.description}</td><td><Money v={j.amount} /></td>
                <td>{j.auto ? <Tag tone="mu">تلقائي</Tag> : <Tag tone="in">يدوي — {j.created_by ?? ""}</Tag>}</td><td><Link href={`/finance/vouchers/${j.id}`} className="btn sm">عرض</Link></td></tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع ({rows.length} سند)</td><td><Money v={rows.reduce((s, j) => s + j.amount, 0)} /></td><td colSpan={2}></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
