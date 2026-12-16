import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { SUPPLIER_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addSupplier, toggleSupplier } from "../actions";

export default async function Suppliers() {
  const me = await requireModule("fin");
  const sb = await db();
  const [{ data: s }, { data: p }] = await Promise.all([
    sb.from("kh_suppliers").select("*").order("name"),
    sb.from("kh_purchases").select("supplier_id, amount, paid"),
  ]);
  const agg = new Map<string, { total: number; paid: number }>();
  (p ?? []).forEach((x) => { if (!x.supplier_id) return; const a = agg.get(x.supplier_id) ?? { total: 0, paid: 0 }; a.total += Number(x.amount); a.paid += Number(x.paid); agg.set(x.supplier_id, a); });
  const ed = canEdit(me, "fin");
  return (
    <>
      <PageHead title="الموردون" sub="موردو القماش والخشب والمواد، مع مجموع المشتريات والمستحق لكل مورد." />
      <div className="grid g21">
        <div className="card">
          {(s ?? []).length === 0 ? <Empty>لا موردين</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>المورد</th><th>النوع</th><th>الهاتف</th><th>المشتريات</th><th>المدفوع</th><th>المستحق له</th><th></th></tr></thead>
              <tbody>{(s ?? []).map((x) => {
                const a = agg.get(x.id) ?? { total: 0, paid: 0 };
                return (
                  <tr key={x.id} style={{ opacity: x.active ? 1 : 0.5 }}><td><b>{x.name}</b>{x.notes ? <div className="sub">{x.notes}</div> : null}</td><td><Tag tone="mu">{SUPPLIER_KINDS[x.kind]}</Tag></td><td className="num">{x.phone ?? "—"}</td>
                    <td><Money v={a.total} /></td><td><Money v={a.paid} /></td><td><Money v={a.total - a.paid} className={a.total - a.paid > 0 ? "late" : ""} /></td>
                    <td>{ed ? <form action={toggleSupplier}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="active" value={String(!x.active)} /><button className="btn sm">{x.active ? "إيقاف" : "تفعيل"}</button></form> : null}</td></tr>
                );
              })}</tbody>
            </table></div>
          )}
        </div>
        {ed ? (
          <div className="card"><h2>مورد جديد</h2>
            <ActionForm action={addSupplier} resetOnOk>
              <div className="frm">
                <label className="fld">الاسم<input className="inp" name="name" required /></label>
                <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" /></label>
                <label className="fld">النوع<select className="sel" name="kind"><Opts list={Object.entries(SUPPLIER_KINDS)} /></select></label>
                <label className="fld full">ملاحظات<input className="inp" name="notes" /></label>
              </div>
              <Submit>إضافة</Submit>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}
