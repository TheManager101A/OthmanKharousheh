import Link from "next/link";
import { AutoSelect } from "@/components/forms";
import { ChequesForm } from "@/components/cheques-form";
import { ChequeTag, Empty, Money, PageHead, SubNav } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { setChequeStatus } from "../actions";

const VIEWS: [string, string][] = [["all", "كل الشيكات"], ["pending", "بانتظار الإيداع"], ["due", "مستحقة اليوم أو قبل"], ["deposited", "مودعة بالبنك"], ["cleared", "محصّلة"], ["bounced", "مرتجعة"]];

export default async function Cheques({ searchParams }: { searchParams: Promise<{ v?: string; customer?: string; q?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : VIEWS.some(([k]) => k === sp.v) ? sp.v! : "all";
  const sb = await db();
  const t = today();
  const nav = (
    <SubNav items={[
      ...VIEWS.map(([k, l]) => ({ href: `/finance/cheques?v=${k}`, label: l, on: v === k })),
      ...(ed ? [{ href: "/finance/cheques?v=new", label: "＋ شيك جديد", on: v === "new", add: true }] : []),
    ]} />
  );

  if (v === "new") {
    const [cust, orders] = await Promise.all([
      sb.from("kh_customers").select("id, name, phone").order("name").limit(3000),
      sp.customer ? sb.from("kh_orders_v").select("id, code, statement, remaining").eq("customer_id", sp.customer).eq("cancelled", false).gt("remaining", 0).order("no", { ascending: false }) : Promise.resolve({ data: [] as { id: string; code: string; statement: string | null; remaining: number }[] }),
    ]);
    return (
      <>
        <PageHead title="إدخال شيك جديد" sub="اختار الزبون، وبعدها دخّل شيك أو أكثر مرة وحدة (رقم الشيك، البنك، تاريخ الاستحقاق، المبلغ). الشيكات بتنحسب من مدفوعات الزبون." />
        {nav}
        <div className="card" style={{ maxWidth: 900 }}>
          <form method="get" className="fl">
            <input type="hidden" name="v" value="new" />
            <label className="fld" style={{ flex: 1 }}>الزبون
              <AutoSelect name="customer" defaultValue={sp.customer ?? ""}><option value="">— اختار الزبون —</option>{(cust.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}</AutoSelect>
            </label>
          </form>
          {sp.customer ? <ChequesForm key={sp.customer} customerId={sp.customer} orders={(orders.data ?? []).map((o) => ({ id: o.id, label: `${o.code} — ${o.statement ?? ""} — متبقي ${Math.round(Number(o.remaining))} ₪` }))} /> : <Empty>اختار الزبون أول</Empty>}
        </div>
      </>
    );
  }

  let q = sb.from("kh_payments").select("id, amount, cheque_no, cheque_bank, cheque_due, cheque_status, kh_customers(id, name), kh_orders(id, code)").eq("method", "cheque").order("cheque_due", { ascending: true, nullsFirst: false });
  if (v === "due") q = q.eq("cheque_status", "pending").lte("cheque_due", t);
  else if (v !== "all") q = q.eq("cheque_status", v);
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`cheque_no.ilike.%${s}%,cheque_bank.ilike.%${s}%`); }
  const { data } = await q;
  const rows = data ?? [];
  return (
    <>
      <PageHead title="الشيكات" sub="الشيك بيمشي: بانتظار الإيداع ← مودع بالبنك ← محصّل أو مرتجع. المرتجع بينشال من مدفوعات الزبون لحاله." />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <input type="hidden" name="v" value={v} />
          <label className="fld" style={{ flex: 1, maxWidth: 360 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="رقم الشيك أو البنك" /></label>
          <button className="btn">بحث</button>
        </form>
        {rows.length === 0 ? <Empty>ما في شيكات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>رقم الشيك</th><th>البنك</th><th>الزبون</th><th>الطلبية</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th><th>تغيير الحالة</th><th></th></tr></thead>
            <tbody>{rows.map((c) => {
              const cu = c.kh_customers as unknown as { id: string; name: string } | null, o = c.kh_orders as unknown as { id: string; code: string } | null;
              const due = c.cheque_due && c.cheque_due <= t && c.cheque_status === "pending";
              const St = ({ s, label, cls }: { s: string; label: string; cls?: string }) => <form action={setChequeStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={s} /><button className={`btn sm ${cls ?? ""}`}>{label}</button></form>;
              return (
                <tr key={c.id}>
                  <td className="num"><b>{c.cheque_no ?? "—"}</b></td><td>{c.cheque_bank ?? "—"}</td>
                  <td>{cu ? <Link href={`/customers/${cu.id}`}>{cu.name}</Link> : "—"}</td><td className="num">{o?.code ?? "على الحساب"}</td>
                  <td><b><Money v={c.amount} /></b></td>
                  <td className={`num${due ? " late" : ""}`}>{dshow(c.cheque_due)}{due ? " ⚠" : ""}</td>
                  <td><ChequeTag s={c.cheque_status ?? "pending"} /></td>
                  <td>{ed ? <span className="acts">
                    {c.cheque_status === "pending" ? <St s="deposited" label="إيداع" /> : null}
                    {c.cheque_status === "pending" || c.cheque_status === "deposited" ? <St s="cleared" label="تحصيل" cls="pri" /> : null}
                    {c.cheque_status !== "bounced" && c.cheque_status !== "cleared" ? <St s="bounced" label="ارتجاع" cls="dng" /> : null}
                    {c.cheque_status === "bounced" || c.cheque_status === "cleared" ? <St s="pending" label="إرجاع لبانتظار الإيداع" /> : null}
                  </span> : null}</td>
                  <td><Link href={`/finance/payments/${c.id}`} className="btn sm">عرض</Link></td>
                </tr>
              );
            })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع ({rows.length} شيك)</td><td><Money v={rows.reduce((a, r) => a + Number(r.amount), 0)} /></td><td colSpan={4}></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
