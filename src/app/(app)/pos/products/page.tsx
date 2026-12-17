import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { saveProduct, toggleProduct } from "../actions";

type Pr = { id?: string; name: string; price: number; stock: number; barcode: string | null };
const Fields = ({ p }: { p?: Pr }) => (
  <div className="frm">
    {p?.id ? <input type="hidden" name="id" value={p.id} /> : null}
    <label className="fld">اسم المنتج<input className="inp" name="name" defaultValue={p?.name} required /></label>
    <label className="fld">السعر ₪ (شامل الضريبة)<input className="inp" type="number" min="0" step="any" name="price" defaultValue={p?.price ?? 0} /></label>
    <label className="fld">المخزون<input className="inp" type="number" min="0" step="any" name="stock" defaultValue={p?.stock ?? 0} /></label>
    <label className="fld">الباركود<input className="inp" name="barcode" defaultValue={p?.barcode ?? ""} dir="ltr" /></label>
  </div>
);

export default async function Products() {
  const me = await requireModule("pos");
  const ed = canEdit(me, "pos");
  const sb = await db();
  const { data } = await sb.from("kh_products").select("*").order("active", { ascending: false }).order("name");
  return (
    <>
      <PageHead title="المنتجات الجاهزة" sub="القطع الجاهزة اللي بتنباع مباشرة من المعرض عبر نقطة البيع." />
      <div className="card">
        {(data ?? []).length === 0 ? <Empty>لا منتجات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>المنتج</th><th>السعر</th><th>المخزون</th><th>الباركود</th><th></th></tr></thead>
            <tbody>{(data ?? []).map((p) => (
              <tr key={p.id} style={{ opacity: p.active ? 1 : 0.5 }}>
                <td><b>{p.name}</b></td><td><Money v={p.price} /></td><td>{Number(p.stock) <= 0 ? <Tag tone="er">نفد</Tag> : <span className="num">{Number(p.stock)}</span>}</td><td className="num">{p.barcode ?? "—"}</td>
                <td>{ed ? (
                  <details><summary className="btn sm">تعديل</summary>
                    <div className="card" style={{ position: "absolute", zIndex: 5, width: "min(520px, 90vw)", insetInlineEnd: 30, boxShadow: "0 10px 30px rgba(0,0,0,.15)" }}>
                      <ActionForm action={saveProduct}><Fields p={{ ...p, price: Number(p.price), stock: Number(p.stock) }} /><Submit>حفظ</Submit></ActionForm>
                      <form action={toggleProduct}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={String(!p.active)} /><button className="btn sm dng">{p.active ? "إيقاف المنتج" : "تفعيل"}</button></form>
                    </div>
                  </details>
                ) : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {ed ? <div className="card" style={{ maxWidth: 820 }}><h2>منتج جديد</h2><ActionForm action={saveProduct} resetOnOk><Fields /><Submit>إضافة</Submit></ActionForm></div> : null}
    </>
  );
}
