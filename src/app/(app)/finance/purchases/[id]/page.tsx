import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { InfoList, Money, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { dshow, dtshow } from "@/lib/format";
import { PURCHASE_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { payPurchase } from "../../actions";

export default async function PurchaseView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const sp = await searchParams;
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: p }, staff, { data: lines }] = await Promise.all([sb.from("kh_purchases").select("*, kh_suppliers(id, name, phone), kh_orders(id, code, statement)").eq("id", id).maybeSingle(), staffDirectory(), sb.from("kh_purchase_lines").select("*").eq("purchase_id", id).order("sort")]);
  if (!p) notFound();
  const s = p.kh_suppliers as { id: string; name: string; phone: string | null } | null;
  const o = p.kh_orders as { id: string; code: string; statement: string | null } | null;
  const rem = Number(p.amount) - Number(p.paid);
  return (
    <>
      <PageHead title={`فاتورة مشتريات #${p.no}`}><Link href="/finance/purchases" className="btn">→ رجوع</Link></PageHead>
      {sp.created ? <div className="msg-ok" style={{ marginBottom: 12 }}>انحفظت الفاتورة وانعمل قيدها ✓</div> : null}
      {(lines ?? []).length ? (
        <div className="card" style={{ marginBottom: 14 }}><h2>الأصناف</h2>
          <div className="tw"><table>
            <thead><tr><th>#</th><th>الصنف / الوصف</th><th>الكمية</th><th>الوحدة</th><th>السعر</th><th>النوع</th><th>المجموع</th></tr></thead>
            <tbody>{(lines ?? []).map((l, i) => <tr key={l.id}><td>{i + 1}</td><td>{l.description}</td><td className="num">{Number(l.qty)}</td><td>{l.unit ?? ""}</td><td><Money v={l.price} /></td><td className="sub">{PURCHASE_KINDS[l.kind ?? ""] ?? "أخرى"}</td><td><Money v={Number(l.qty) * Number(l.price)} /></td></tr>)}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={6}>الإجمالي</td><td><Money v={p.amount} /></td></tr></tfoot>
          </table></div>
        </div>
      ) : null}
      <div className="grid g21">
        <div className="card">
          <InfoList rows={[
            ["المورد", s ? <Link key="s" href={`/finance/suppliers/${s.id}`}>{s.name}</Link> : null], ["هاتف المورد", s?.phone],
            ["النوع", PURCHASE_KINDS[p.kind] ?? p.kind], ["البيان", p.description], ["التاريخ", dshow(p.bought_on)],
            ["الطلبية", o ? <Link key="o" href={`/orders/${o.id}`}>{o.code} — {o.statement ?? ""}</Link> : null],
            ["المبلغ الكلي", <Money key="a" v={p.amount} />], ["المدفوع", <Money key="p" v={p.paid} />],
            ["المتبقي للمورد", rem < 0.01 ? <Tag key="r" tone="ok">مسدّدة</Tag> : <Money key="r" v={rem} className="late" />],
            ["سجّلها", `${staff.find((x) => x.id === p.created_by)?.full_name ?? "—"} — ${dtshow(p.created_at)}`],
          ]} />
        </div>
        {canEdit(me, "fin") && rem >= 0.01 ? (
          <div className="card"><h2>دفعة للمورد</h2>
            <ActionForm action={payPurchase}>
              <input type="hidden" name="id" value={p.id} />
              <label className="fld">المبلغ ₪<input className="inp" type="number" name="add" min="0.01" step="any" defaultValue={Math.round(rem)} /></label>
              <Submit>تسجيل الدفعة</Submit>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}
