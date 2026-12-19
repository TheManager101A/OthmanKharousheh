import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, Kpi, Money, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { customerBalances } from "@/lib/balances";
import { addCustomer } from "./actions";

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; owe?: string }> }) {
  const me = await requireModule("customers");
  const { q, owe } = await searchParams;
  const all = await customerBalances();
  let list = q ? all.filter((c) => `${c.name} ${c.phone ?? ""} ${c.city ?? ""}`.includes(q.trim())) : all;
  if (owe === "1") list = list.filter((c) => c.balance >= 1);
  list = [...list].sort((a, b) => b.balance - a.balance);
  const sum = (k: "total" | "paidCash" | "chequesOpen" | "balance") => all.reduce((a, c) => a + Math.max(0, c[k]), 0);
  return (
    <>
      <PageHead title="التجار والوسطاء والأرصدة" sub="كل وسيط (تاجر أو صاحب معرض) بتنجمع طلبياته على حسابه: طلبياته وتكلفتها مع النقل، كم دفع نقداً/تحويل، كم عليه شيكات لسا ما انصرفت، وشو الباقي غير مغطى. اضغط على الزبون لتفاصيل كل طلبية وإدخال الشيكات وكشف الحساب الشهري (المقاصة)." />
      <div className="kpis">
        <Kpi label="الوسطاء" value={all.length} />
        <Kpi label="مجموع الطلبيات + النقل" value={<Money v={sum("total")} />} />
        <Kpi label="المدفوع نقداً / تحويل" value={<Money v={sum("paidCash")} />} />
        <Kpi label="شيكات بانتظار الصرف" value={<Money v={sum("chequesOpen")} />} />
        <Kpi label="الباقي غير المغطى" value={<Money v={sum("balance")} />} alert={sum("balance") > 0} />
      </div>
      <div className="card">
        <form className="fl" method="get">
          <input className="inp" style={{ flex: 1 }} name="q" defaultValue={q} placeholder="بحث بالاسم أو الهاتف أو المدينة…" />
          <label className="chk"><input type="checkbox" name="owe" value="1" defaultChecked={owe === "1"} /> اللي عليهم باقي فقط</label>
          <button className="btn">بحث</button>
        </form>
        {list.length === 0 ? <Empty>لا يوجد زبائن — بينضافوا تلقائياً مع أول طلبية</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الزبون</th><th>الهاتف</th><th>الطلبيات</th><th>التكلفة (طلبيات + نقل)</th><th>مدفوع نقداً/تحويل</th><th>شيكات محصّلة</th><th>شيكات بانتظار الصرف</th><th>الباقي</th><th>الحالة</th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/customers/${c.id}`} style={{ fontWeight: 700, color: "var(--br)" }}>{c.name}</Link><div className="sub">{c.city ?? ""}</div></td>
                <td className="num">{c.phone ?? "—"}</td>
                <td className="num">{c.orders}{c.open ? <span className="sub"> ({c.open} قيد التنفيذ)</span> : null}</td>
                <td><Money v={c.total} />{c.transport ? <div className="sub">منها نقل <Money v={c.transport} /></div> : null}</td>
                <td><Money v={c.paidCash} /></td>
                <td><Money v={c.chequesCleared} /></td>
                <td>{c.chequesOpen ? <Money v={c.chequesOpen} /> : "—"}{c.bounced ? <div><Tag tone="er">مرتجع <Money v={c.bounced} /></Tag></div> : null}</td>
                <td><b><Money v={c.balance} className={c.balance >= 1 ? "late" : ""} /></b></td>
                <td>{c.balance < 1 ? <Tag tone="ok">مسدّد</Tag> : c.chequesOpen ? <Tag tone="wn">جزء بشيكات</Tag> : <Tag tone="er">عليه باقي</Tag>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {canEdit(me, "customers") ? (
        <details className="card"><summary style={{ cursor: "pointer", fontWeight: 700 }}>＋ زبون جديد</summary>
          <ActionForm action={addCustomer}>
            <div className="frm">
              <label className="fld">الاسم<input className="inp" name="name" required /></label>
              <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" /></label>
              <label className="fld">هاتف آخر<input className="inp" name="phone2" dir="ltr" /></label>
              <label className="fld">المدينة<input className="inp" name="city" /></label>
              <label className="fld">العنوان<input className="inp" name="address" /></label>
              <label className="fld full">ملاحظات<textarea name="notes" /></label>
            </div>
            <Submit>حفظ الزبون</Submit>
          </ActionForm>
        </details>
      ) : null}
    </>
  );
}
