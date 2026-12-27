import Link from "next/link";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { CHQ_STATUS, VOUCHER_KINDS } from "@/lib/accounting";
import { dshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** البحث الأساسي بالمالية: رقم شيك، رقم سند، رقم فاتورة، اسم زبون أو مورد، حساب، أو كلمة زي «شيكات». */
export default async function FinSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireModule("fin");
  const q = ((await searchParams).q ?? "").trim();
  if (!q) return (<><PageHead title="🔎 بحث بالمالية" sub="اكتب فوق رقم شيك أو رقم سند أو رقم فاتورة أو اسم زبون أو مورد أو حساب — أو كلمة زي «شيكات» أو «سندات قبض»." /><Empty>اكتب شو بدك تدوّر عليه</Empty></>);
  const t = q.replace(/[%,()]/g, " ").trim();
  const num = /^\d+$/.test(t) ? Number(t) : null;
  const w = t.replace(/^ال/, "");
  const wantAll = { cheques: /شيك|شيكات/.test(t) && !/\d/.test(t), receipts: /سندات? قبض|مقبوضات/.test(t), payments: /سندات? (صرف|دفع)/.test(t), journals: /سندات? قيد|قيود/.test(t), sales: /فواتير? مبيعات|مبيعات/.test(t), purchases: /فواتير? مشتريات|مشتريات/.test(t), expenses: /مصاريف|مصروفات/.test(t) };
  const keyword = Object.values(wantAll).some(Boolean);
  const sb = await db();
  const like = `%${t}%`;
  const [chq, jr, sl, pu, ex, acc] = await Promise.all([
    (() => { let x = sb.from("kh_cheques").select("id, dir, cheque_no, bank, due_date, amount, status, party:kh_accounts!kh_cheques_party_account_id_fkey(name)").order("due_date").limit(300); if (!wantAll.cheques) x = x.or(`cheque_no.ilike.${like},bank.ilike.${like}`); return wantAll.cheques || !keyword ? x : null; })(),
    (() => { let x = sb.from("kh_journal").select("id, no, kind, entry_date, description, ref_table").order("entry_date", { ascending: false }).limit(200);
      if (wantAll.receipts) x = x.eq("kind", "receipt"); else if (wantAll.payments) x = x.eq("kind", "payment"); else if (wantAll.journals) x = x.eq("kind", "journal");
      else if (keyword) return null; else x = num != null ? x.or(`no.eq.${num},description.ilike.${like}`) : x.ilike("description", like);
      return x; })(),
    (() => { let x = sb.from("kh_sales").select("id, no, sold_on, description, amount, kh_customers(name)").order("sold_on", { ascending: false }).limit(100); if (wantAll.sales) return x; if (keyword) return null; return num != null ? x.or(`no.eq.${num},description.ilike.${like}`) : x.ilike("description", like); })(),
    (() => { let x = sb.from("kh_purchases").select("id, no, bought_on, description, amount, kh_suppliers(name)").order("bought_on", { ascending: false }).limit(100); if (wantAll.purchases) return x; if (keyword) return null; return num != null ? x.or(`no.eq.${num},description.ilike.${like}`) : x.ilike("description", like); })(),
    (() => { const x = sb.from("kh_expenses").select("id, spent_on, description, amount").order("spent_on", { ascending: false }).limit(100); if (wantAll.expenses) return x; if (keyword) return null; return x.ilike("description", like); })(),
    keyword ? null : sb.from("kh_accounts").select("id, code, name, customer_id, supplier_id, is_group").or(`name.ilike.%${w}%,code.ilike.${t}%`).order("code").limit(60),
  ].map((p) => p ?? Promise.resolve({ data: null }))) as { data: Record<string, unknown>[] | null }[];
  // شيكات باسم الزبون/المورد كمان
  let cheques = (chq.data ?? []) as { id: string; dir: string; cheque_no: string | null; bank: string | null; due_date: string | null; amount: number; status: string; party: { name: string } | null }[];
  if (!keyword) {
    const { data: byName } = await sb.from("kh_cheques").select("id, dir, cheque_no, bank, due_date, amount, status, party:kh_accounts!kh_cheques_party_account_id_fkey!inner(name)").ilike("party.name", `%${w}%`).limit(200);
    ((byName ?? []) as unknown as typeof cheques).forEach((c) => { if (!cheques.some((x) => x.id === c.id)) cheques.push(c); });
  }
  const journals = (jr.data ?? []) as { id: string; no: number; kind: string; entry_date: string; description: string | null; ref_table: string | null }[];
  const sales = (sl.data ?? []) as { id: string; no: number; sold_on: string; description: string | null; amount: number; kh_customers: { name: string } | null }[];
  const purchases = (pu.data ?? []) as { id: string; no: number; bought_on: string; description: string | null; amount: number; kh_suppliers: { name: string } | null }[];
  const expenses = (ex.data ?? []) as { id: string; spent_on: string; description: string | null; amount: number }[];
  const accounts = (acc.data ?? []) as { id: string; code: string; name: string; customer_id: string | null; supplier_id: string | null; is_group: boolean }[];
  const total = cheques.length + journals.length + sales.length + purchases.length + expenses.length + accounts.length;
  const Sec = ({ title, n, children }: { title: string; n: number; children: React.ReactNode }) => (n ? <div className="card"><h2>{title} <span className="sub">({n})</span></h2>{children}</div> : null);
  return (
    <>
      <PageHead title={`🔎 نتائج «${q}»`} sub={total ? `${total} نتيجة` : "ما في نتائج — جرّب رقم ثاني أو جزء من الاسم"} />
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Sec title="الحسابات" n={accounts.length}>
          <div className="tw"><table><tbody>{accounts.map((a) => <tr key={a.id}><td className="num">{a.code}</td><td><Link href={`/finance/ledger?r=statement&acc=${a.id}`}>{a.name}</Link> {a.customer_id ? <Tag tone="mu">زبون</Tag> : a.supplier_id ? <Tag tone="mu">مورد</Tag> : a.is_group ? <Tag tone="mu">رئيسي</Tag> : null}</td><td><Link href={`/finance/ledger?r=statement&acc=${a.id}`} className="btn sm">كشف حساب</Link></td></tr>)}</tbody></table></div>
        </Sec>
        <Sec title="الشيكات" n={cheques.length}>
          <div className="tw"><table><thead><tr><th>رقم الشيك</th><th>النوع</th><th>البنك</th><th>من / لـ</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th></tr></thead>
            <tbody>{cheques.map((c) => <tr key={c.id}><td className="num"><Link href={`/finance/cheques/${c.id}`}><b>{c.cheque_no ?? "—"}</b></Link></td><td>{c.dir === "in" ? "وارد" : "صادر"}</td><td>{c.bank ?? ""}</td><td>{c.party?.name ?? "—"}</td><td><Money v={c.amount} /></td><td className="num">{dshow(c.due_date)}</td><td><Tag tone={CHQ_STATUS[c.status]?.tone ?? "mu"}>{CHQ_STATUS[c.status]?.label ?? c.status}</Tag></td></tr>)}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع</td><td><Money v={cheques.reduce((a, c) => a + Number(c.amount), 0)} /></td><td colSpan={2}></td></tr></tfoot></table></div>
        </Sec>
        <Sec title="السندات والقيود" n={journals.length}>
          <div className="tw"><table><thead><tr><th>رقم</th><th>النوع</th><th>التاريخ</th><th>البيان</th></tr></thead>
            <tbody>{journals.map((j) => <tr key={j.id}><td className="num"><Link href={`/finance/vouchers/${j.id}`}><b>{j.no}</b></Link></td><td>{j.ref_table === "cheque_move" ? "حركة شيك" : VOUCHER_KINDS[j.kind] ?? j.kind}</td><td className="num">{dshow(j.entry_date)}</td><td>{j.description}</td></tr>)}</tbody></table></div>
        </Sec>
        <Sec title="فواتير المبيعات" n={sales.length}>
          <div className="tw"><table><tbody>{sales.map((x) => <tr key={x.id}><td className="num"><Link href={`/finance/invoices/sale/${x.id}`}><b>#{x.no}</b></Link></td><td className="num">{dshow(x.sold_on)}</td><td>{x.kh_customers?.name ?? "زبون نقدي"}</td><td>{x.description}</td><td><Money v={x.amount} /></td></tr>)}</tbody></table></div>
        </Sec>
        <Sec title="فواتير المشتريات" n={purchases.length}>
          <div className="tw"><table><tbody>{purchases.map((x) => <tr key={x.id}><td className="num"><Link href={`/finance/purchases/${x.id}`}><b>#{x.no}</b></Link></td><td className="num">{dshow(x.bought_on)}</td><td>{x.kh_suppliers?.name ?? "—"}</td><td>{x.description}</td><td><Money v={x.amount} /></td></tr>)}</tbody></table></div>
        </Sec>
        <Sec title="المصروفات" n={expenses.length}>
          <div className="tw"><table><tbody>{expenses.map((x) => <tr key={x.id}><td className="num"><Link href={`/finance/expenses/${x.id}`}>{dshow(x.spent_on)}</Link></td><td>{x.description}</td><td><Money v={x.amount} /></td></tr>)}</tbody></table></div>
        </Sec>
      </div>
    </>
  );
}
