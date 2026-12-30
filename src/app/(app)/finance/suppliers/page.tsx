import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, Opts, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { SUPPLIER_KINDS, supplierKind } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addSupplier } from "../actions";

export default async function Suppliers({ searchParams }: { searchParams: Promise<{ v?: string; q?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : sp.v && (sp.v in SUPPLIER_KINDS || sp.v === "materials") ? sp.v : "all";
  const nav = (
    <SubNav items={[
      { href: "/finance/suppliers", label: "كل الموردين", on: v === "all" },
      ...Object.entries(SUPPLIER_KINDS).map(([k, l]) => ({ href: `/finance/suppliers?v=${k}`, label: l, on: v === k })),
      ...(ed ? [{ href: "/finance/suppliers?v=new", label: "＋ مورد جديد", on: v === "new", add: true }] : []),
    ]} />
  );
  if (v === "new") {
    return (
      <>
        <PageHead title="مورد جديد" />
        {nav}
        <div className="card" style={{ maxWidth: 760 }}>
          <ActionForm action={addSupplier} resetOnOk>
            <div className="frm">
              <label className="fld">اسم المورد<input className="inp" name="name" required /></label>
              <label className="fld">نوع المورد<select className="sel" name="kind"><Opts list={Object.entries(SUPPLIER_KINDS)} /></select></label>
              <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" /></label>
              <label className="fld">رقم الواتساب<input className="inp" name="whatsapp" dir="ltr" placeholder="مثال: 0599123456" /></label>
              <label className="fld">العنوان<input className="inp" name="address" /></label>
              <label className="fld full">ملاحظات<input className="inp" name="notes" placeholder="مثال: بيعطي دفع على 60 يوم" /></label>
            </div>
            <Submit>إضافة المورد</Submit>
          </ActionForm>
        </div>
      </>
    );
  }
  const sb = await db();
  let q = sb.from("kh_suppliers").select("*").order("active", { ascending: false }).order("name");
  if (v !== "all") q = q.eq("kind", v);
  if (sp.q) q = q.ilike("name", `%${sp.q.replace(/[%,()]/g, "")}%`);
  const [{ data: s }, { data: p }] = await Promise.all([q, sb.from("kh_purchases").select("supplier_id, amount, paid")]);
  const agg = new Map<string, { total: number; paid: number }>();
  (p ?? []).forEach((x) => { if (!x.supplier_id) return; const a = agg.get(x.supplier_id) ?? { total: 0, paid: 0 }; a.total += Number(x.amount); a.paid += Number(x.paid); agg.set(x.supplier_id, a); });
  const rows = s ?? [];
  return (
    <>
      <PageHead title="الموردون" />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          {v !== "all" ? <input type="hidden" name="v" value={v} /> : null}
          <label className="fld" style={{ flex: 1, maxWidth: 360 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="اسم المورد" /></label>
        </form>
        {rows.length === 0 ? <Empty>ما في موردين هون</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>المورد</th><th>النوع</th><th>الهاتف</th><th>المشتريات</th><th>المدفوع</th><th>المستحق له</th><th></th></tr></thead>
            <tbody>{rows.map((x) => {
              const a = agg.get(x.id) ?? { total: 0, paid: 0 };
              return (
                <tr key={x.id} className="clk" style={{ opacity: x.active ? 1 : 0.55 }}>
                  <td><b>{x.name}</b>{x.active ? null : <> <Tag tone="mu">موقوف</Tag></>}</td><td><Tag tone="mu">{supplierKind(x.kind)}</Tag></td><td className="num">{x.phone ?? "—"}</td>
                  <td><Money v={a.total} /></td><td><Money v={a.paid} /></td><td><Money v={a.total - a.paid} className={a.total - a.paid > 0 ? "late" : ""} /></td>
                  <td><Link href={`/finance/suppliers/${x.id}`} className="btn sm">عرض</Link></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
