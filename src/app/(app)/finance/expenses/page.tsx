import Link from "next/link";
import { ExpenseVoucherForm } from "@/components/fin-forms";
import { accOptions, loadAccounts } from "@/lib/accounting";
import { Empty, Money, Opts, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { monthRange } from "@/lib/finance";
import { EXPENSE_CATS, PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Expenses({ searchParams }: { searchParams: Promise<{ v?: string; m?: string; cat?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : "list";
  const nav = (
    <SubNav items={[
      { href: "/finance/expenses", label: "عرض المصروفات", on: v === "list" },
      ...(ed ? [{ href: "/finance/expenses?v=new", label: "＋ سند مصاريف", on: v === "new", add: true }] : []),
    ]} />
  );
  if (v === "new") {
    const accounts = await loadAccounts();
    return (
      <>
        <PageHead title="سند صرف مصاريف" sub="أكثر من مصروف بنفس السند — كل مصروف بتختاره من دليل الحسابات بالبحث، وبيتسجّل قيده لحاله." />
        {nav}
        <div className="card" style={{ maxWidth: 1000 }}><ExpenseVoucherForm accounts={accOptions(accounts, (a) => a.type === "expense")} todayStr={today()} /></div>
      </>
    );
  }
  const r = monthRange(sp.m);
  const sb = await db();
  let q = sb.from("kh_expenses").select("*, kh_expense_lines(id)").gte("spent_on", r.from).lte("spent_on", r.to).order("spent_on", { ascending: false });
  if (sp.cat) q = q.eq("category", sp.cat);
  const { data } = await q;
  const rows = data ?? [];
  return (
    <>
      <PageHead title="المصروفات" />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <label className="fld">الشهر<input className="inp" type="month" name="m" defaultValue={r.month} /></label>
          <label className="fld">البند<select className="sel" name="cat" defaultValue={sp.cat ?? ""}><Opts empty="كل البنود" list={Object.entries(EXPENSE_CATS)} /></select></label>
        </form>
        {rows.length === 0 ? <Empty>ما في مصروفات بهالشهر</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>الطريقة</th><th>المبلغ</th><th></th></tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.id} className="clk"><td className="num">{dshow(x.spent_on)}</td><td><Tag tone="mu">{(x.kh_expense_lines as { id: string }[] | null)?.length ? `${(x.kh_expense_lines as { id: string }[]).length} بنود` : EXPENSE_CATS[x.category] ?? x.category}</Tag></td><td>{x.description}</td><td>{PAY_METHODS[x.method] ?? x.method}</td><td><b><Money v={x.amount} /></b></td>
                <td><Link href={`/finance/expenses/${x.id}`} className="btn sm">عرض</Link></td></tr>
            ))}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع</td><td><Money v={rows.reduce((a, x) => a + Number(x.amount), 0)} /></td><td></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
