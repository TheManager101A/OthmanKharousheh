import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, PageHead, SubNav } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { addFinCustomer } from "../pro-actions";

/** الزبائن بالمالية: إضافة زبون (زي المورد) ورصيد كل زبون من دليل الحسابات. */
export default async function FinCustomers({ searchParams }: { searchParams: Promise<{ v?: string; q?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : "list";
  const nav = <SubNav items={[{ href: "/finance/customers", label: "كل الزبائن", on: v === "list" }, ...(ed ? [{ href: "/finance/customers?v=new", label: "＋ زبون جديد", on: v === "new", add: true }] : [])]} />;
  if (v === "new") return (
    <>
      <PageHead title="زبون جديد" sub="الزبون بينفتحله حساب بدليل الحسابات لحاله (تحت «الزبائن»)، وبيظهر بفواتير المبيعات وسندات القبض والطلبيات." />
      {nav}
      <div className="card" style={{ maxWidth: 820 }}>
        <ActionForm action={addFinCustomer} resetOnOk>
          <div className="frm">
            <label className="fld">اسم الزبون<input className="inp" name="name" required /></label>
            <label className="fld">الهاتف<input className="inp" name="phone" type="tel" dir="ltr" /></label>
            <label className="fld">هاتف ثاني<input className="inp" name="phone2" type="tel" dir="ltr" /></label>
            <label className="fld">المدينة<input className="inp" name="city" /></label>
            <label className="fld">العنوان<input className="inp" name="address" /></label>
            <label className="fld full">ملاحظات<input className="inp" name="notes" /></label>
          </div>
          <Submit className="btn gold">إضافة الزبون</Submit>
        </ActionForm>
      </div>
    </>
  );
  const sb = await db();
  let q = sb.from("kh_customers").select("id, name, phone, city").order("name").limit(5000);
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`name.ilike.%${s}%,phone.ilike.%${s}%`); }
  const [{ data: cs }, { data: accs }] = await Promise.all([q, sb.from("kh_accounts").select("id, code, customer_id").not("customer_id", "is", null)]);
  const accMap = new Map((accs ?? []).map((a) => [a.customer_id as string, a]));
  const ids = (accs ?? []).map((a) => a.id);
  const { data: lines } = ids.length ? await sb.from("kh_journal_lines").select("account_id, debit, credit").in("account_id", ids).limit(50000) : { data: [] };
  const bal = new Map<string, number>();
  (lines ?? []).forEach((l) => bal.set(l.account_id, (bal.get(l.account_id) ?? 0) + Number(l.debit) - Number(l.credit)));
  const rows = cs ?? [];
  return (
    <>
      <PageHead title="الزبائن" sub="رصيد كل زبون من القيود المحاسبية: موجب = عليه لنا، سالب = إله عندنا." />
      {nav}
      <div className="card">
        <form method="get" className="filters"><label className="fld" style={{ flex: 1, maxWidth: 360 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="اسم الزبون أو رقمه" /></label></form>
        {rows.length === 0 ? <Empty>ما في زبائن</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>رمز الحساب</th><th>الزبون</th><th>الهاتف</th><th>المدينة</th><th>الرصيد</th><th></th></tr></thead>
            <tbody>{rows.map((c) => { const a = accMap.get(c.id); const b = a ? bal.get(a.id) ?? 0 : 0; return (
              <tr key={c.id}><td className="num">{a?.code ?? "—"}</td><td><b>{c.name}</b></td><td className="num">{c.phone ?? "—"}</td><td>{c.city ?? "—"}</td>
                <td>{Math.abs(b) < 0.01 ? "—" : <><Money v={Math.abs(b)} className={b > 0 ? "late" : ""} /> <span className="sub">{b > 0 ? "عليه" : "إله"}</span></>}</td>
                <td><span className="acts">{a ? <Link href={`/finance/ledger?r=statement&acc=${a.id}`} className="btn sm">كشف حساب</Link> : null}{ed && a ? <Link href={`/finance/vouchers?v=new-receipt&acc=${a.id}`} className="btn sm">سند قبض</Link> : null}</span></td></tr>
            ); })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
