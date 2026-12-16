import Link from "next/link";
import { Kpi, Money, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { customerBalances } from "@/lib/balances";
import { monthRange, periodFigures } from "@/lib/finance";
import { fmt } from "@/lib/format";
import { EXPENSE_CATS, PAY_METHODS, PURCHASE_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function FinanceSummary({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireModule("fin");
  const { m } = await searchParams;
  const r = monthRange(m);
  const sb = await db();
  const [f, bals, cheq, purOpen, year] = await Promise.all([
    periodFigures(r),
    customerBalances(),
    sb.from("kh_payments").select("amount, cheque_due, cheque_status").eq("method", "cheque").in("cheque_status", ["pending", "deposited"]),
    sb.from("kh_purchases").select("amount, paid"),
    sb.from("kh_orders").select("sale_price, sale_date").eq("sold", "yes").eq("cancelled", false).gte("sale_date", `${r.month.slice(0, 4)}-01-01`).lte("sale_date", `${r.month.slice(0, 4)}-12-31`),
  ]);
  const receivable = bals.filter((b) => b.balance > 0).reduce((a, b) => a + b.balance, 0);
  const payable = (purOpen.data ?? []).reduce((a, p) => a + Number(p.amount) - Number(p.paid), 0);
  const chequesOpen = (cheq.data ?? []).reduce((a, c) => a + Number(c.amount), 0);
  const months = Array.from({ length: 12 }, (_, i) => (year.data ?? []).filter((x) => Number(x.sale_date!.slice(5, 7)) === i + 1).reduce((a, x) => a + Number(x.sale_price), 0));
  const mx = Math.max(...months, 1);
  const prev = monthRange(new Date(Date.UTC(Number(r.month.slice(0, 4)), Number(r.month.slice(5)) - 2, 1)).toISOString().slice(0, 7)).month;
  const next = monthRange(new Date(Date.UTC(Number(r.month.slice(0, 4)), Number(r.month.slice(5)), 1)).toISOString().slice(0, 7)).month;

  return (
    <>
      <PageHead title={`الملخص المالي — ${r.month}`} sub="المبيعات تُحسب من الطلبيات المعلّمة «بيع الطلبية = نعم» حسب تاريخ البيع. الأسعار شاملة الضريبة.">
        <Link className="btn sm" href={`/finance?m=${prev}`}>→ الشهر السابق</Link>
        <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} /><button className="btn sm">عرض</button></form>
        <Link className="btn sm" href={`/finance?m=${next}`}>الشهر التالي ←</Link>
      </PageHead>
      <div className="kpis">
        <Kpi label="مبيعات الشهر" value={<Money v={f.salesTotal} />} hint={`${f.salesCount} طلبية مباعة`} />
        <Kpi label="المقبوضات" value={<Money v={f.collected} />} />
        <Kpi label="المشتريات" value={<Money v={f.purchases} />} />
        <Kpi label="المصروفات" value={<Money v={f.expenses} />} />
        <Kpi label="الرواتب المعتمدة" value={<Money v={f.wages} />} />
        <Kpi label="صافي الربح التقديري" value={<Money v={f.profit} />} hint="المبيعات بدون ضريبة − المشتريات − المصروفات − الرواتب" alert={f.profit < 0} />
      </div>
      <div className="kpis">
        <Kpi label="ذمم الزبائن (كل الفترات)" value={<Money v={receivable} />} href="/customers/balances" />
        <Kpi label="شيكات بانتظار التحصيل" value={<Money v={chequesOpen} />} href="/finance/cheques" />
        <Kpi label="مستحق للموردين" value={<Money v={payable} />} href="/finance/purchases" />
        <Kpi label="ضريبة المبيعات (الشهر)" value={<Money v={f.salesVat} />} />
      </div>
      <div className="grid g3">
        <div className="card"><h2>المقبوضات حسب الطريقة</h2>{Object.entries(f.byMethod).map(([k, v]) => <div key={k} className="rowb"><span>{PAY_METHODS[k]}</span><Money v={v} /></div>)}{!Object.keys(f.byMethod).length ? <span className="sub">—</span> : null}</div>
        <div className="card"><h2>المصروفات حسب البند</h2>{Object.entries(f.expByCat).map(([k, v]) => <div key={k} className="rowb"><span>{EXPENSE_CATS[k]}</span><Money v={v} /></div>)}{!Object.keys(f.expByCat).length ? <span className="sub">—</span> : null}</div>
        <div className="card"><h2>المشتريات حسب النوع</h2>{Object.entries(f.purByKind).map(([k, v]) => <div key={k} className="rowb"><span>{PURCHASE_KINDS[k]}</span><Money v={v} /></div>)}{!Object.keys(f.purByKind).length ? <span className="sub">—</span> : null}</div>
      </div>
      <div className="card">
        <h2>المبيعات الشهرية {r.month.slice(0, 4)}</h2>
        <div className="bars">{months.map((v, i) => <div key={i} title={`${i + 1}: ${fmt(v)} ₪`} style={{ height: `${Math.max(2, (v / mx) * 100)}%`, background: i + 1 === Number(r.month.slice(5)) ? "var(--wal)" : undefined }} />)}</div>
        <div className="rowb sub">{months.map((_, i) => <span key={i}>{i + 1}</span>)}</div>
      </div>
    </>
  );
}
