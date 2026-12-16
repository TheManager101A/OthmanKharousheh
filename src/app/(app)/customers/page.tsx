import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { customerBalances } from "@/lib/balances";
import { REGIONS } from "@/lib/meta";
import { addCustomer } from "./actions";

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireModule("customers");
  const { q } = await searchParams;
  const all = await customerBalances();
  const list = q ? all.filter((c) => `${c.name} ${c.phone ?? ""} ${c.city ?? ""}`.includes(q.trim())) : all;
  return (
    <>
      <PageHead title="الزبائن" sub={`${all.length} زبون · اضغط على الزبون لعرض طلبياته ودفعاته وتذاكر الدعم الخاصة فيه`} />
      {canEdit(me, "customers") ? (
        <details className="card"><summary style={{ cursor: "pointer", fontWeight: 700 }}>＋ زبون جديد</summary>
          <ActionForm action={addCustomer}>
            <div className="frm">
              <label className="fld">الاسم<input className="inp" name="name" required /></label>
              <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" /></label>
              <label className="fld">هاتف آخر<input className="inp" name="phone2" dir="ltr" /></label>
              <label className="fld">المدينة<input className="inp" name="city" /></label>
              <label className="fld">المنطقة<select className="sel" name="region"><option value="w">الضفة الغربية</option><option value="i">الداخل</option></select></label>
              <label className="fld">العنوان<input className="inp" name="address" /></label>
              <label className="fld full">ملاحظات<textarea name="notes" /></label>
            </div>
            <Submit>حفظ الزبون</Submit>
          </ActionForm>
        </details>
      ) : null}
      <div className="card">
        <form className="fl" method="get"><input className="inp" style={{ flex: 1 }} name="q" defaultValue={q} placeholder="بحث بالاسم أو الهاتف أو المدينة…" /><button className="btn">بحث</button></form>
        {list.length === 0 ? <Empty>لا يوجد زبائن</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الزبون</th><th>الهاتف</th><th>المدينة</th><th>المنطقة</th><th>الطلبيات</th><th>قيد التنفيذ</th><th>الرصيد المستحق</th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/customers/${c.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{c.name}</Link></td>
                <td className="num">{c.phone ?? "—"}</td><td>{c.city ?? "—"}</td><td>{REGIONS[c.region]?.label}</td>
                <td className="num">{c.orders}</td><td className="num">{c.open}</td>
                <td><Money v={c.balance} className={c.balance > 0 ? "late" : ""} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
