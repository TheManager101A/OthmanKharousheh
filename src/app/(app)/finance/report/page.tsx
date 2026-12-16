import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { customerBalances } from "@/lib/balances";
import { company } from "@/lib/data";
import { fmt, today } from "@/lib/format";
import { periodFigures } from "@/lib/finance";
import { EXPENSE_CATS, PAY_METHODS, PURCHASE_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function StockTakeReport({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireModule("fin");
  const sp = await searchParams;
  const t = today();
  const from = sp.from || `${t.slice(0, 7)}-01`, to = sp.to || t;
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
      <form method="get" className="card fl noprint">
        <b>الجرد المالي للفترة</b>
        <label className="fld" style={{ flexDirection: "row", alignItems: "center" }}>من<input className="inp" type="date" name="from" defaultValue={from} /></label>
        <label className="fld" style={{ flexDirection: "row", alignItems: "center" }}>إلى<input className="inp" type="date" name="to" defaultValue={to} /></label>
        <button className="btn">عرض</button><PrintButton />
      </form>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12 }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b><div className="sub">الجرد المالي — الأرباح والخسائر والأرصدة</div></div>
          <div style={{ textAlign: "end" }}><b className="num">{from} ← {to}</b><div className="sub">طُبع: <span className="num">{t}</span></div></div>
        </div>
        <h3 style={{ margin: "16px 0 6px" }}>قائمة الدخل</h3>
        <table><tbody>
          <Row l={`المبيعات (${f.salesCount} طلبية) شامل الضريبة`} v={f.salesTotal} />
          <Row l="ضريبة القيمة المضافة على المبيعات" v={f.salesVat} neg />
          <Row l="صافي المبيعات" v={f.salesNet} b />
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
