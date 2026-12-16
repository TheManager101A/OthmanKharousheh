import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { PaymentForm } from "@/components/payment-form";
import { ChequeTag, Empty, Money, Opts, PageHead } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { monthRange } from "@/lib/finance";
import { PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { deletePayment } from "../actions";

export default async function Payments({ searchParams }: { searchParams: Promise<{ m?: string; method?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const r = monthRange(sp.m);
  const sb = await db();
  let q = sb.from("kh_payments").select("*, kh_customers(id, name), kh_orders(id, code)").gte("paid_on", r.from).lte("paid_on", r.to).order("paid_on", { ascending: false });
  if (sp.method) q = q.eq("method", sp.method);
  const [{ data }, orders] = await Promise.all([
    q,
    sb.from("kh_orders_v").select("id, code, cust_name, remaining, customer_id").gt("remaining", 0).eq("cancelled", false).order("no", { ascending: false }).limit(500),
  ]);
  const rows = data ?? [];
  return (
    <>
      <PageHead title={`المقبوضات — ${r.month}`}>
        <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} />
          <select className="sel" name="method" defaultValue={sp.method ?? ""} style={{ height: 32 }}><Opts empty="كل الطرق" list={Object.entries(PAY_METHODS)} /></select><button className="btn sm">عرض</button></form>
      </PageHead>
      <div className="grid g21">
        <div className="card">
          {rows.length === 0 ? <Empty>لا مقبوضات في هذه الفترة</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>التاريخ</th><th>الزبون</th><th>الطلبية</th><th>الطريقة</th><th>المبلغ</th><th>ملاحظة</th><th></th></tr></thead>
              <tbody>{rows.map((p) => {
                const c = p.kh_customers as { id: string; name: string } | null, o = p.kh_orders as { id: string; code: string } | null;
                return (
                  <tr key={p.id}><td className="num">{dshow(p.paid_on)}</td><td>{c ? <Link href={`/customers/${c.id}`}>{c.name}</Link> : "—"}</td><td className="num">{o ? <Link href={`/orders/${o.id}`}>{o.code}</Link> : "على الحساب"}</td>
                    <td>{PAY_METHODS[p.method]} {p.cheque_status ? <ChequeTag s={p.cheque_status} /> : null}</td><td><b><Money v={p.amount} /></b></td><td className="sub">{p.note ?? ""}</td>
                    <td>{canAppr(me, "fin") ? <form action={deletePayment}><input type="hidden" name="id" value={p.id} /><ConfirmButton message="حذف الدفعة؟">✕</ConfirmButton></form> : null}</td></tr>
                );
              })}</tbody>
              <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>المجموع (بدون المرتجع)</td><td><Money v={rows.filter((p) => p.cheque_status !== "bounced").reduce((a, p) => a + Number(p.amount), 0)} /></td><td colSpan={2}></td></tr></tfoot>
            </table></div>
          )}
        </div>
        {canEdit(me, "fin") ? (
          <div className="card"><h2>سند قبض جديد</h2>
            <PaymentFormWithCustomer orders={(orders.data ?? []).map((o) => ({ id: o.id, label: `${o.code} — ${o.cust_name ?? ""} — متبقي ${Math.round(Number(o.remaining))} ₪` }))} todayStr={today()} />
            <span className="sub">لدفعة على حساب زبون بدون طلبية، سجّلها من صفحة الزبون.</span>
          </div>
        ) : null}
      </div>
    </>
  );
}

function PaymentFormWithCustomer({ orders, todayStr }: { orders: { id: string; label: string }[]; todayStr: string }) {
  return <PaymentForm orders={orders} todayStr={todayStr} />;
}
