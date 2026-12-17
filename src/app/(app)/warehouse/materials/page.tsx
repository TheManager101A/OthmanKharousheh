import { ActionForm, Submit } from "@/components/forms";
import { Empty, Kpi, Money, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups } from "@/lib/data";
import { dtshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { addMaterial, moveStock, requestPurchase } from "../actions";

export default async function Materials({ searchParams }: { searchParams: Promise<{ low?: string }> }) {
  const me = await requireModule("inv");
  const { low } = await searchParams;
  const ed = canEdit(me, "inv");
  const sb = await db();
  const [m, mv, lk] = await Promise.all([
    sb.from("kh_materials").select("*, kh_suppliers(name), kh_warehouses(name)").eq("active", true).order("name"),
    sb.from("kh_stock_moves").select("*, kh_materials(name, unit)").order("created_at", { ascending: false }).limit(25),
    lookups(),
  ]);
  const all = m.data ?? [];
  const list = low === "1" ? all.filter((x) => Number(x.qty) < Number(x.min_qty)) : all;
  const lowN = all.filter((x) => Number(x.qty) < Number(x.min_qty)).length;
  return (
    <>
      <PageHead title="المواد الخام" sub="خشب، إسفنج، أقمشة، دهانات وإكسسوارات — إدخال وصرف مع سجل حركات، وتنبيه عند النزول تحت الحد الأدنى.">
        <a href={low === "1" ? "/warehouse/materials" : "/warehouse/materials?low=1"} className={`pill${low === "1" ? " on" : ""}`}>تحت الحد الأدنى · {lowN}</a>
      </PageHead>
      <div className="kpis">
        <Kpi label="الأصناف" value={all.length} />
        <Kpi label="تحت الحد الأدنى" value={lowN} alert={lowN > 0} />
        <Kpi label="قيمة المخزون" value={<Money v={all.reduce((a, x) => a + Number(x.qty) * Number(x.cost), 0)} />} />
      </div>
      <div className="card">
        {list.length === 0 ? <Empty>لا أصناف</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الصنف</th><th>الرصيد</th><th>الحد الأدنى</th><th>الحالة</th><th>كلفة الوحدة</th><th>المورّد</th><th>المخزن</th>{ed ? <th>حركة</th> : null}</tr></thead>
            <tbody>{list.map((x) => {
              const q = Number(x.qty), mi = Number(x.min_qty);
              return (
                <tr key={x.id}>
                  <td><b>{x.name}</b></td><td className="num"><b>{q}</b> {x.unit}</td><td className="num">{mi}</td>
                  <td>{q < mi ? <span className="acts"><Tag tone="er">نقص</Tag>{ed ? <form action={requestPurchase}><input type="hidden" name="id" value={x.id} /><button className="btn sm gold">اطلب</button></form> : null}</span> : q < mi * 1.3 ? <Tag tone="wn">قارب</Tag> : <Tag tone="ok">كافٍ</Tag>}</td>
                  <td><Money v={x.cost} /></td><td>{(x.kh_suppliers as { name: string } | null)?.name ?? "—"}</td><td>{(x.kh_warehouses as { name: string } | null)?.name ?? "—"}</td>
                  {ed ? <td>
                    <ActionForm action={moveStock} resetOnOk style={{ gap: 4 }}>
                      <input type="hidden" name="id" value={x.id} />
                      <div className="fl" style={{ flexWrap: "nowrap" }}>
                        <input className="inp" name="qty" type="number" min="0.01" step="any" placeholder="الكمية" style={{ width: 80, height: 32 }} required />
                        <input className="inp" name="note" placeholder="ملاحظة / طلبية" style={{ width: 120, height: 32 }} />
                        <button className="btn sm" name="dir" value="in">＋ إدخال</button>
                        <button className="btn sm" name="dir" value="out">− صرف</button>
                      </div>
                    </ActionForm>
                  </td> : null}
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
      <div className="grid g2">
        {ed ? (
          <div className="card"><h2>صنف جديد</h2>
            <ActionForm action={addMaterial} resetOnOk>
              <div className="frm">
                <label className="fld">الاسم<input className="inp" name="name" required /></label>
                <label className="fld">الوحدة<input className="inp" name="unit" defaultValue="م" /></label>
                <label className="fld">الكمية الحالية<input className="inp" type="number" step="any" name="qty" defaultValue={0} /></label>
                <label className="fld">الحد الأدنى<input className="inp" type="number" step="any" name="min_qty" defaultValue={10} /></label>
                <label className="fld">كلفة الوحدة ₪<input className="inp" type="number" step="any" name="cost" defaultValue={0} /></label>
                <label className="fld">المورّد<select className="sel" name="supplier_id"><Opts empty="—" list={lk.suppliers.map((s) => [s.id, s.name])} /></select></label>
                <label className="fld">المخزن<select className="sel" name="warehouse_id"><Opts empty="—" list={lk.warehouses.map((s) => [s.id, s.name])} /></select></label>
              </div>
              <Submit>إضافة</Submit>
            </ActionForm>
          </div>
        ) : null}
        <div className="card"><h2>آخر الحركات</h2>
          {(mv.data ?? []).length === 0 ? <span className="sub">لا حركات</span> : (mv.data ?? []).map((x) => {
            const mm = x.kh_materials as { name: string; unit: string } | null;
            return <div key={x.id} className="rowb" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6 }}><span><b>{mm?.name}</b> <span className="sub">{x.note ?? ""} · {x.staff_name}</span></span><span className="num" style={{ color: Number(x.qty) > 0 ? "var(--ok)" : "var(--er)", fontWeight: 700 }}>{Number(x.qty) > 0 ? "+" : ""}{Number(x.qty)} {mm?.unit} · {dtshow(x.created_at)}</span></div>;
          })}
        </div>
      </div>
    </>
  );
}
