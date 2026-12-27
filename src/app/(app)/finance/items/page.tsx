import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { PURCHASE_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { saveItem, toggleItem } from "../pro-actions";

const KINDS: Record<string, string> = { both: "بيع وشراء", sale: "للبيع", purchase: "للشراء" };
type Item = { id: string; code: string | null; name: string; unit: string; price: number; cost: number; kind: string; pur_kind: string; notes: string | null; active: boolean };

function ItemFields({ it }: { it?: Item }) {
  return (
    <div className="frm">
      <label className="fld">اسم الصنف<input className="inp" name="name" required defaultValue={it?.name} placeholder="مثال: قماش مخمل رمادي" /></label>
      <label className="fld">رمز الصنف (اختياري)<input className="inp num" name="code" defaultValue={it?.code ?? ""} placeholder="مثال: F-102" /></label>
      <label className="fld">الوحدة<input className="inp" name="unit" defaultValue={it?.unit ?? "قطعة"} list="units" /></label>
      <label className="fld">سعر البيع ₪<input className="inp num" type="number" name="price" min="0" step="any" defaultValue={it ? it.price : ""} /></label>
      <label className="fld">سعر الشراء ₪<input className="inp num" type="number" name="cost" min="0" step="any" defaultValue={it ? it.cost : ""} /></label>
      <label className="fld">الاستعمال<select className="sel" name="kind" defaultValue={it?.kind ?? "both"}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="fld">حساب المشتريات<select className="sel" name="pur_kind" defaultValue={it?.pur_kind ?? "other"}>{Object.entries(PURCHASE_KINDS).map(([k, v]) => <option key={k} value={k}>مشتريات {v}</option>)}</select></label>
      <label className="fld full">ملاحظات<input className="inp" name="notes" defaultValue={it?.notes ?? ""} /></label>
      <datalist id="units">{["قطعة", "متر", "لوح", "كغم", "لتر", "طقم", "علبة", "رول", "متر مربع"].map((u) => <option key={u} value={u} />)}</datalist>
    </div>
  );
}

/** الأصناف: بتضيف أصناف زي ما بدك، ولكل صنف سعر بيع وسعر شراء ووحدة — وبتنختار بفواتير المبيعات والمشتريات. */
export default async function Items({ searchParams }: { searchParams: Promise<{ v?: string; q?: string; e?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : "list";
  const nav = <SubNav items={[{ href: "/finance/items", label: "كل الأصناف", on: v === "list" }, ...(ed ? [{ href: "/finance/items?v=new", label: "＋ صنف جديد", on: v === "new", add: true }] : [])]} />;
  if (v === "new") return (
    <>
      <PageHead title="صنف جديد" sub="سعر البيع بينزل لحاله بفاتورة المبيعات، وسعر الشراء بفاتورة المشتريات (وبتقدر تغيّره بالفاتورة)." />
      {nav}
      <div className="card" style={{ maxWidth: 900 }}><ActionForm action={saveItem} resetOnOk><ItemFields /><Submit className="btn gold">إضافة الصنف</Submit></ActionForm></div>
    </>
  );
  const sb = await db();
  let q = sb.from("kh_products").select("id, code, name, unit, price, cost, kind, pur_kind, notes, active").order("active", { ascending: false }).order("name");
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`name.ilike.%${s}%,code.ilike.%${s}%`); }
  const { data } = await q;
  const rows = (data ?? []) as Item[];
  const edit = rows.find((r) => r.id === sp.e);
  return (
    <>
      <PageHead title="الأصناف" sub="كل صنف بسعر بيع وسعر شراء ووحدة. بيظهر بفواتير المبيعات والمشتريات بالبحث." />
      {nav}
      {edit && ed ? (
        <div className="card" style={{ maxWidth: 900, marginBottom: 14 }}><h2>✎ تعديل الصنف: {edit.name}</h2>
          <ActionForm action={saveItem}><input type="hidden" name="id" value={edit.id} /><ItemFields it={edit} /><div className="acts"><Submit className="btn gold">حفظ</Submit><a href="/finance/items" className="btn">إلغاء</a></div></ActionForm>
        </div>
      ) : null}
      <div className="card">
        <form method="get" className="filters"><label className="fld" style={{ flex: 1, maxWidth: 360 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="اسم الصنف أو رمزه" /></label></form>
        {rows.length === 0 ? <Empty>ما في أصناف لسا — اكبس «＋ صنف جديد»</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الرمز</th><th>الصنف</th><th>الوحدة</th><th>سعر البيع</th><th>سعر الشراء</th><th>الاستعمال</th><th>حساب المشتريات</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}>
                <td className="num">{r.code ?? "—"}</td><td><b>{r.name}</b>{r.notes ? <div className="sub">{r.notes}</div> : null}</td><td>{r.unit}</td>
                <td><Money v={r.price} /></td><td><Money v={r.cost} /></td><td><Tag tone="mu">{KINDS[r.kind] ?? r.kind}</Tag></td><td className="sub">{PURCHASE_KINDS[r.pur_kind] ?? "أخرى"}</td>
                <td>{ed ? <span className="acts"><a href={`/finance/items?e=${r.id}`} className="btn sm">✎ تعديل</a>
                  <form action={toggleItem}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(!r.active)} /><button className="btn sm">{r.active ? "إيقاف" : "تفعيل"}</button></form></span> : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
