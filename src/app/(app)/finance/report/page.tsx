import Link from "next/link";
import { PrintButton } from "@/components/forms";
import { SubNav } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { customerBalances } from "@/lib/balances";
import { company } from "@/lib/data";
import { fmt, today } from "@/lib/format";
import { periodFigures } from "@/lib/finance";
import { EXPENSE_CATS, PAY_METHODS, PURCHASE_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Quick periods for the filter bar (m = 1..12). */
function periods(t: string): { key: string; label: string; from: string; to: string }[] {
  const y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7));
  const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
  const q = Math.floor((m - 1) / 3), qs = q * 3 + 1;
  const m3 = m - 2 <= 0 ? m + 10 : m - 2, y3 = m - 2 <= 0 ? y - 1 : y;
  return [
    { key: "month", label: "هذا الشهر", from: `${y}-${pad(m)}-01`, to: t },
    { key: "prev", label: "الشهر الماضي", from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${lastDay(py, pm)}` },
    { key: "3m", label: "آخر 3 شهور", from: `${y3}-${pad(m3)}-01`, to: t },
    { key: "quarter", label: "هذا الربع", from: `${y}-${pad(qs)}-01`, to: t },
    { key: "year", label: "هذه السنة", from: `${y}-01-01`, to: t },
    { key: "lastyear", label: "السنة الماضية", from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ];
}

export default async function StockTakeReport({ searchParams }: { searchParams: Promise<{ p?: string; from?: string; to?: string }> }) {
  await requireModule("fin");
  const sp = await searchParams;
  const t = today();
  const list = periods(t);
  const custom = sp.p === "custom" || (!sp.p && (sp.from || sp.to));
  const pick = list.find((x) => x.key === sp.p) ?? list[0];
  const from = custom ? sp.from || pick.from : pick.from, to = custom ? sp.to || t : pick.to;
  const active = custom ? "custom" : pick.key;
  const sb = await db();
  const [f, co, bals, mats, purOpen] = await Promise.all([
    periodFigures({ from, to }), company(), customerBalances(),
    sb.from("kh_materials").select("qty, cost").eq("active", true),
    sb.from("kh_purchases").select("amount, paid"),
  ]);
  const receivable = bals.filter((b) => b.balance > 0).reduce((a, b) => a + b.balance, 0);
  const stockValue = (mats.data ?? []).reduce((a, m) => a + Number(m.qty) * Number(m.cost), 0);
  const payable = (purOpen.data ?? []).reduce((a, p) => a + Number(p.amount) - Number(p.paid), 0);
  const Row = ({ l, v, b, neg }: { l: string; v: number; b?: boolean; neg?: boolean }) => (
    <tr><td style={{ fontWeight: b ? 700 : 400 }}>{l}</td><td className="num" style={{ textAlign: "end", fontWeight: b ? 700 : 400, color: neg ? "#a33a3a" : undefined }}>{neg ? "− " : ""}{fmt(v)} ₪</td></tr>
  );
  return (
    <>
      <SubNav items={[
        ...list.map((x) => ({ href: `/finance/report?p=${x.key}`, label: x.label, on: active === x.key })),
        { href: `/finance/report?p=custom&from=${from}&to=${to}`, label: "فترة مخصصة", on: active === "custom" },
      ]} />
      <div className="card noprint">
        <form method="get" className="filters">
          <input type="hidden" name="p" value="custom" />
          <label className="fld">من تاريخ<input className="inp" type="date" name="from" defaultValue={from} /></label>
          <label className="fld">إلى تاريخ<input className="inp" type="date" name="to" defaultValue={to} /></label>
          <button className="btn">عرض الفترة</button>
          <span style={{ marginInlineStart: "auto" }} className="fl"><Link href="/finance/report" className="btn">إعادة ضبط</Link><PrintButton /></span>
        </form>
      </div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12 }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b><div className="sub">الجرد المالي — الأرباح والخسائر والأرصدة</div></div>
          <div style={{ textAlign: "end" }}><b className="num">{from} ← {to}</b><div className="sub">طُبع: <span className="num">{t}</span></div></div>
        </div>
        <h3 style={{ margin: "16px 0 6px" }}>قائمة الدخل</h3>
        <table><tbody>
          <Row l={`المبيعات (${f.salesCount} طلبية)`} v={f.salesTotal} b />
          {Object.entries(f.purByKind).map(([k, v]) => <Row key={k} l={`مشتريات ${PURCHASE_KINDS[k]}`} v={v} neg />)}
          {Object.entries(f.expByCat).map(([k, v]) => <Row key={k} l={`مصروف ${EXPENSE_CATS[k]}`} v={v} neg />)}
          <Row l="الرواتب المعتمدة" v={f.wages} neg />
          <Row l="صافي الربح / الخسارة" v={f.profit} b />
        </tbody></table>
        <h3 style={{ margin: "16px 0 6px" }}>الحركة النقدية</h3>
        <table><tbody>
          {Object.entries(f.byMethod).map(([k, v]) => <Row key={k} l={`مقبوضات ${PAY_METHODS[k]}`} v={v} />)}
          <Row l="مجموع المقبوضات" v={f.collected} b />
          <Row l="المدفوع للموردين من مشتريات الفترة" v={f.purchasesPaid} neg />
          <Row l="المصروفات" v={f.expenses} neg />
        </tbody></table>
        <h3 style={{ margin: "16px 0 6px" }}>الأرصدة كما في تاريخ الطباعة</h3>
        <table><tbody>
          <Row l="ذمم الزبائن (مستحق للشركة)" v={receivable} />
          <Row l="مستحق للموردين" v={payable} />
          <Row l="قيمة مخزون المواد الخام (بالكلفة)" v={stockValue} />
        </tbody></table>
        <div className="rowb" style={{ marginTop: 40 }}><span>توقيع المحاسب: ____________</span><span>اعتماد المدير العام: ____________</span></div>
      </div>
    </>
  );
}
