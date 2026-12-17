import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ConfirmButton, PrintButton } from "@/components/forms";
import { ChequeTag, InfoList, Money, PageHead } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { company, staffDirectory } from "@/lib/data";
import { dshow, dtshow, fmt } from "@/lib/format";
import { PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { deletePayment, setChequeStatus } from "../../actions";

export default async function PaymentView({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: p }, co, staff] = await Promise.all([
    sb.from("kh_payments").select("*, kh_customers(id, name, phone), kh_orders(id, code, statement)").eq("id", id).maybeSingle(),
    company(), staffDirectory(),
  ]);
  if (!p) notFound();
  const c = p.kh_customers as { id: string; name: string; phone: string | null } | null;
  const o = p.kh_orders as { id: string; code: string; statement: string | null } | null;
  const by = staff.find((s) => s.id === p.created_by)?.full_name;
  const isCheque = p.method === "cheque";
  const ed = canEdit(me, "fin");
  async function del(fd: FormData) { "use server"; await deletePayment(fd); redirect("/finance/payments"); }
  return (
    <>
      <PageHead title={isCheque ? "تفاصيل الشيك" : "سند قبض"}>
        <div className="fl noprint">
          <Link href={isCheque ? "/finance/cheques" : "/finance/payments"} className="btn">→ رجوع</Link>
          <PrintButton label="🖨 طباعة السند" />
        </div>
      </PageHead>
      <div className="card noprint">
        <InfoList rows={[
          ["المبلغ", <Money key="a" v={p.amount} />],
          ["التاريخ", <span key="d" className="num">{dshow(p.paid_on)}</span>],
          ["الزبون", c ? <Link key="c" href={`/customers/${c.id}`}>{c.name}</Link> : null],
          ["الطلبية", o ? <Link key="o" href={`/orders/${o.id}`}>{o.code} — {o.statement ?? ""}</Link> : "دفعة على الحساب"],
          ["طريقة الدفع", PAY_METHODS[p.method] ?? p.method],
          ...(isCheque ? [
            ["رقم الشيك", p.cheque_no], ["البنك", p.cheque_bank], ["تاريخ الاستحقاق", dshow(p.cheque_due)],
            ["حالة الشيك", <ChequeTag key="s" s={p.cheque_status ?? "pending"} />],
          ] as [string, React.ReactNode][] : []),
          ["ملاحظة", p.note],
          ["سجّلها", by ? `${by} — ${dtshow(p.created_at)}` : dtshow(p.created_at)],
        ]} />
        <div className="fl">
          {ed && isCheque && p.cheque_status === "pending" ? <form action={setChequeStatus}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="deposited" /><button className="btn">إيداع بالبنك</button></form> : null}
          {ed && isCheque && (p.cheque_status === "pending" || p.cheque_status === "deposited") ? <form action={setChequeStatus}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="cleared" /><button className="btn pri">تحصيل</button></form> : null}
          {ed && isCheque && p.cheque_status !== "bounced" && p.cheque_status !== "cleared" ? <form action={setChequeStatus}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="bounced" /><button className="btn dng">ارتجاع</button></form> : null}
          {canAppr(me, "fin") ? <form action={del} style={{ marginInlineStart: "auto" }}><input type="hidden" name="id" value={p.id} /><ConfirmButton message="حذف هالدفعة نهائياً؟">حذف الدفعة</ConfirmButton></form> : null}
        </div>
      </div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12 }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b><div className="sub">{co.phone} {co.address}</div></div>
          <div style={{ textAlign: "end" }}><b style={{ fontSize: 18 }}>سند قبض</b><div className="sub num">{p.id.slice(0, 8).toUpperCase()} · {dshow(p.paid_on)}</div></div>
        </div>
        <table style={{ marginTop: 16 }}><tbody>
          <tr><td>استلمنا من السيد/ة</td><td><b>{c?.name ?? "—"}</b></td></tr>
          <tr><td>مبلغ وقدره</td><td><b className="num">{fmt(p.amount)} ₪</b></td></tr>
          <tr><td>وذلك عن</td><td>{o ? `الطلبية ${o.code} — ${o.statement ?? ""}` : "دفعة على الحساب"}</td></tr>
          <tr><td>طريقة الدفع</td><td>{PAY_METHODS[p.method]}{isCheque ? ` — شيك رقم ${p.cheque_no ?? "—"}، ${p.cheque_bank ?? ""}، يستحق ${dshow(p.cheque_due)}` : ""}</td></tr>
          {p.note ? <tr><td>ملاحظة</td><td>{p.note}</td></tr> : null}
        </tbody></table>
        <div className="rowb" style={{ marginTop: 48 }}><span>توقيع المستلم: ____________</span><span>توقيع المحاسب: ____________</span></div>
      </div>
    </>
  );
}
