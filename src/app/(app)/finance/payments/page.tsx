import Link from "next/link";
import { AutoSelect } from "@/components/forms";
import { PaymentForm } from "@/components/payment-form";
import { ChequeTag, Empty, Money, Opts, PageHead, SubNav } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { monthRange } from "@/lib/finance";
import { PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Payments({ searchParams }: { searchParams: Promise<{ v?: string; m?: string; method?: string; customer?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : "list";
  const sb = await db();
  const nav = (
    <SubNav items={[
      { href: "/finance/payments", label: "عرض المقبوضات", on: v === "list" },
      ...(ed ? [{ href: "/finance/payments?v=new", label: "＋ سند قبض جديد", on: v === "new", add: true }] : []),
    ]} />
  );

  if (v === "new") {
    const [cust, orders] = await Promise.all([
      sb.from("kh_customers").select("id, name, phone").order("name").limit(3000),
      (() => { let q = sb.from("kh_orders_v").select("id, code, cust_name, statement, remaining").gt("remaining", 0).eq("cancelled", false).order("no", { ascending: false }).limit(800); if (sp.customer) q = q.eq("customer_id", sp.customer); return q; })(),
    ]);
    const list = (orders.data ?? []).map((o) => ({ id: o.id, label: `${o.code} — ${sp.customer ? o.statement ?? "" : o.cust_name ?? ""} — متبقي ${Math.round(Number(o.remaining))} ₪` }));
    return (
      <>
        <PageHead title="سند قبض جديد" sub="اختار الزبون عشان تظهر طلبياته غير المسدّدة، أو تسجّل دفعة على حسابه بدون طلبية." />
        {nav}
        <div className="card" style={{ maxWidth: 820 }}>
          <form method="get" className="fl">
            <input type="hidden" name="v" value="new" />
            <label className="fld" style={{ flex: 1 }}>الزبون
              <AutoSelect name="customer" defaultValue={sp.customer ?? ""}><option value="">كل الزبائن (اختيار من الطلبيات)</option>{(cust.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}</AutoSelect>
            </label>
          </form>
          <PaymentForm key={sp.customer ?? "all"} customerId={sp.customer || undefined} orders={list} todayStr={today()} />
        </div>
      </>
    );
  }

  const r = monthRange(sp.m);
  let q = sb.from("kh_payments").select("id, paid_on, amount, method, cheque_status, note, kh_customers(id, name), kh_orders(id, code)").gte("paid_on", r.from).lte("paid_on", r.to).order("paid_on", { ascending: false }).order("created_at", { ascending: false });
  if (sp.method) q = q.eq("method", sp.method);
  const { data } = await q;
  const rows = data ?? [];
  return (
    <>
      <PageHead title="المقبوضات" />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <label className="fld">الشهر<input className="inp" type="month" name="m" defaultValue={r.month} /></label>
          <label className="fld">طريقة الدفع<select className="sel" name="method" defaultValue={sp.method ?? ""}><Opts empty="كل الطرق" list={Object.entries(PAY_METHODS)} /></select></label>
          <button className="btn">عرض</button>
        </form>
        {rows.length === 0 ? <Empty>ما في مقبوضات بهالشهر</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>التاريخ</th><th>الزبون</th><th>الطلبية</th><th>الطريقة</th><th>المبلغ</th><th>ملاحظة</th><th></th></tr></thead>
            <tbody>{rows.map((p) => {
              const c = p.kh_customers as unknown as { id: string; name: string } | null, o = p.kh_orders as unknown as { id: string; code: string } | null;
              return (
                <tr key={p.id} className="clk">
                  <td className="num">{dshow(p.paid_on)}</td><td>{c?.name ?? "—"}</td><td className="num">{o?.code ?? "على الحساب"}</td>
                  <td>{PAY_METHODS[p.method]} {p.cheque_status ? <ChequeTag s={p.cheque_status} /> : null}</td>
                  <td><b><Money v={p.amount} /></b></td><td className="sub">{p.note ?? ""}</td>
                  <td><Link href={`/finance/payments/${p.id}`} className="btn sm">عرض</Link></td>
                </tr>
              );
            })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع (بدون الشيكات المرتجعة)</td><td><Money v={rows.filter((p) => p.cheque_status !== "bounced").reduce((a, p) => a + Number(p.amount), 0)} /></td><td colSpan={2}></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
