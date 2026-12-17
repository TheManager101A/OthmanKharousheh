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

export default async function PurchaseView({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: p }, staff] = await Promise.all([sb.from("kh_purchases").select("*, kh_suppliers(id, name, phone), kh_orders(id, code, statement)").eq("id", id).maybeSingle(), staffDirectory()]);
  if (!p) notFound();
  const s = p.kh_suppliers as { id: string; name: string; phone: string | null } | null;
  const o = p.kh_orders as { id: string; code: string; statement: string | null } | null;
  const rem = Number(p.amount) - Number(p.paid);
  return (
    <>
      <PageHead title={`فاتورة مشتريات #${p.no}`}><Link href="/finance/purchases" className="btn">→ رجوع</Link></PageHead>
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
