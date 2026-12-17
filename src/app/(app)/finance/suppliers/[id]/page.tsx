import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, InfoList, Money, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow } from "@/lib/format";
import { PURCHASE_KINDS, SUPPLIER_KINDS, supplierKind } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { toggleSupplier, updateSupplier } from "../../actions";

export default async function SupplierView({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: s }, { data: p }] = await Promise.all([
    sb.from("kh_suppliers").select("*").eq("id", id).maybeSingle(),
    sb.from("kh_purchases").select("id, no, bought_on, kind, description, amount, paid").eq("supplier_id", id).order("bought_on", { ascending: false }),
  ]);
  if (!s) notFound();
  const rows = p ?? [];
  const total = rows.reduce((a, x) => a + Number(x.amount), 0), paid = rows.reduce((a, x) => a + Number(x.paid), 0);
  const ed = canEdit(me, "fin");
  return (
    <>
      <PageHead title={s.name} sub={supplierKind(s.kind)}>
        <div className="fl">
          <Link href="/finance/suppliers" className="btn">→ رجوع</Link>
          {ed ? <Link href={`/finance/purchases?v=new&supplier=${s.id}`} className="btn pri">＋ فاتورة مشتريات من هالمورد</Link> : null}
        </div>
      </PageHead>
      <div className="grid g21">
        <div className="card">
          <InfoList rows={[
            ["النوع", supplierKind(s.kind)], ["الهاتف", s.phone], ["العنوان", s.address], ["ملاحظات", s.notes],
            ["الحالة", s.active ? <Tag key="a" tone="ok">فعّال</Tag> : <Tag key="a" tone="mu">موقوف</Tag>],
            ["مجموع المشتريات", <Money key="t" v={total} />], ["المدفوع", <Money key="p" v={paid} />],
            ["المستحق له", <Money key="r" v={total - paid} className={total - paid > 0 ? "late" : ""} />],
          ]} />
          <h2 style={{ marginTop: 8 }}>فواتير المورد</h2>
          {rows.length === 0 ? <Empty>ما في فواتير لهالمورد</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>#</th><th>التاريخ</th><th>النوع</th><th>البيان</th><th>المبلغ</th><th>المتبقي</th><th></th></tr></thead>
              <tbody>{rows.map((x) => {
                const rem = Number(x.amount) - Number(x.paid);
                return <tr key={x.id}><td className="num">{x.no}</td><td className="num">{dshow(x.bought_on)}</td><td>{PURCHASE_KINDS[x.kind] ?? x.kind}</td><td>{x.description}</td><td><Money v={x.amount} /></td><td>{rem < 0.01 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={rem} className="late" />}</td><td><Link href={`/finance/purchases/${x.id}`} className="btn sm">عرض</Link></td></tr>;
              })}</tbody>
            </table></div>
          )}
        </div>
        {ed ? (
          <div className="card"><h2>تعديل بيانات المورد</h2>
            <ActionForm action={updateSupplier}>
              <input type="hidden" name="id" value={s.id} />
              <div className="frm">
                <label className="fld full">الاسم<input className="inp" name="name" defaultValue={s.name} required /></label>
                <label className="fld full">النوع<select className="sel" name="kind" defaultValue={s.kind}><Opts list={Object.entries(SUPPLIER_KINDS)} /></select></label>
                <label className="fld full">الهاتف<input className="inp" name="phone" dir="ltr" defaultValue={s.phone ?? ""} /></label>
                <label className="fld full">العنوان<input className="inp" name="address" defaultValue={s.address ?? ""} /></label>
                <label className="fld full">ملاحظات<input className="inp" name="notes" defaultValue={s.notes ?? ""} /></label>
              </div>
              <Submit>حفظ</Submit>
            </ActionForm>
            <form action={toggleSupplier}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="active" value={String(!s.active)} /><button className="btn">{s.active ? "إيقاف المورد" : "تفعيل المورد"}</button></form>
          </div>
        ) : null}
      </div>
    </>
  );
}
