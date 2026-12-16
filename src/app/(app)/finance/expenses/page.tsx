import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Empty, Money, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { monthRange } from "@/lib/finance";
import { EXPENSE_CATS, PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addExpense, deleteExpense } from "../actions";

export default async function Expenses({ searchParams }: { searchParams: Promise<{ m?: string; cat?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const r = monthRange(sp.m);
  const sb = await db();
  let q = sb.from("kh_expenses").select("*").gte("spent_on", r.from).lte("spent_on", r.to).order("spent_on", { ascending: false });
  if (sp.cat) q = q.eq("category", sp.cat);
  const { data } = await q;
  const rows = data ?? [];
  const ed = canEdit(me, "fin");
  return (
    <>
      <PageHead title={`المصروفات — ${r.month}`}>
        <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} /><select className="sel" name="cat" defaultValue={sp.cat ?? ""} style={{ height: 32 }}><Opts empty="كل البنود" list={Object.entries(EXPENSE_CATS)} /></select><button className="btn sm">عرض</button></form>
      </PageHead>
      <div className="grid g21">
        <div className="card">
          {rows.length === 0 ? <Empty>لا مصروفات</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>الطريقة</th><th>المبلغ</th><th></th></tr></thead>
              <tbody>{rows.map((x) => (
                <tr key={x.id}><td className="num">{dshow(x.spent_on)}</td><td><Tag tone="mu">{EXPENSE_CATS[x.category]}</Tag></td><td>{x.description}</td><td>{PAY_METHODS[x.method] ?? x.method}</td><td><b><Money v={x.amount} /></b></td>
                  <td>{ed ? <form action={deleteExpense}><input type="hidden" name="id" value={x.id} /><ConfirmButton message="حذف المصروف؟">✕</ConfirmButton></form> : null}</td></tr>
              ))}</tbody>
              <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع</td><td><Money v={rows.reduce((a, x) => a + Number(x.amount), 0)} /></td><td></td></tr></tfoot>
            </table></div>
          )}
        </div>
        {ed ? (
          <div className="card"><h2>مصروف جديد</h2>
            <ActionForm action={addExpense} resetOnOk>
              <div className="frm">
                <label className="fld full">البيان<input className="inp" name="description" required /></label>
                <label className="fld">البند<select className="sel" name="category"><Opts list={Object.entries(EXPENSE_CATS)} /></select></label>
                <label className="fld">المبلغ ₪<input className="inp" type="number" name="amount" min="0.01" step="any" required /></label>
                <label className="fld">الطريقة<select className="sel" name="method"><Opts list={Object.entries(PAY_METHODS)} /></select></label>
                <label className="fld">التاريخ<input className="inp" type="date" name="spent_on" defaultValue={today()} /></label>
              </div>
              <Submit>إضافة</Submit>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}
