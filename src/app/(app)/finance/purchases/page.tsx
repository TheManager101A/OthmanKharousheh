import { ActionForm, Submit } from "@/components/forms";
import { Empty, Money, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { lookups } from "@/lib/data";
import { dshow, today } from "@/lib/format";
import { PURCHASE_KINDS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { addPurchase, payPurchase } from "../actions";

export default async function Purchases({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const me = await requireModule("fin");
  const { open } = await searchParams;
  const sb = await db();
  const [{ data }, lk, orders] = await Promise.all([
    sb.from("kh_purchases").select("*, kh_suppliers(name), kh_orders(code)").order("bought_on", { ascending: false }).limit(300),
    lookups(),
    sb.from("kh_orders").select("id, code, statement").eq("cancelled", false).neq("sold", "yes").order("no", { ascending: false }).limit(300),
  ]);
  const rows = (data ?? []).filter((p) => open !== "1" || Number(p.amount) - Number(p.paid) > 0.01);
  const ed = canEdit(me, "fin");
  return (
    <>
      <PageHead title="المشتريات" sub="فواتير الموردين: قماش، خشب، مواد. سجّل المبلغ والمدفوع، وتابع المتبقي للمورد. تقدر تربط شراء القماش بالطلبية.">
        <a href={open === "1" ? "/finance/purchases" : "/finance/purchases?open=1"} className={`pill${open === "1" ? " on" : ""}`}>غير المسدّدة فقط</a>
      </PageHead>
      <div className="grid g21">
        <div className="card">
          {rows.length === 0 ? <Empty>لا مشتريات</Empty> : (
            <div className="tw"><table>
              <thead><tr><th>#</th><th>التاريخ</th><th>المورد</th><th>النوع</th><th>البيان</th><th>المبلغ</th><th>المدفوع</th><th>المتبقي</th>{ed ? <th>دفعة للمورد</th> : null}</tr></thead>
              <tbody>{rows.map((p) => {
                const rem = Number(p.amount) - Number(p.paid);
                return (
                  <tr key={p.id}><td className="num">{p.no}</td><td className="num">{dshow(p.bought_on)}</td><td>{(p.kh_suppliers as { name: string } | null)?.name ?? "—"}</td><td><Tag tone="mu">{PURCHASE_KINDS[p.kind]}</Tag></td>
                    <td>{p.description}{(p.kh_orders as { code: string } | null)?.code ? <div className="sub num" style={{ textAlign: "start" }}>طلبية {(p.kh_orders as { code: string }).code}</div> : null}</td>
                    <td><Money v={p.amount} /></td><td><Money v={p.paid} /></td><td>{rem < 0.01 ? <Tag tone="ok">مسدّدة</Tag> : <Money v={rem} className="late" />}</td>
                    {ed ? <td>{rem >= 0.01 ? (
                      <ActionForm action={payPurchase} style={{ gap: 4 }}><input type="hidden" name="id" value={p.id} />
                        <div className="fl" style={{ flexWrap: "nowrap" }}><input className="inp" type="number" name="add" min="0.01" step="any" defaultValue={Math.round(rem)} style={{ width: 90, height: 32 }} /><button className="btn sm">دفع</button></div>
                      </ActionForm>
                    ) : null}</td> : null}</tr>
                );
              })}</tbody>
            </table></div>
          )}
        </div>
        {ed ? (
          <div className="card"><h2>فاتورة مشتريات جديدة</h2>
            <ActionForm action={addPurchase} resetOnOk>
              <div className="frm">
                <label className="fld">المورد<select className="sel" name="supplier_id"><Opts empty="—" list={lk.suppliers.filter((s) => s.active).map((s) => [s.id, s.name])} /></select></label>
                <label className="fld">النوع<select className="sel" name="kind"><Opts list={Object.entries(PURCHASE_KINDS)} /></select></label>
                <label className="fld full">البيان<input className="inp" name="description" required placeholder="مثال: 40 م قماش مخمل رمادي" /></label>
                <label className="fld">المبلغ ₪<input className="inp" type="number" name="amount" min="0" step="any" required /></label>
                <label className="fld">المدفوع الآن ₪<input className="inp" type="number" name="paid" min="0" step="any" defaultValue={0} /></label>
                <label className="fld">التاريخ<input className="inp" type="date" name="bought_on" defaultValue={today()} /></label>
                <label className="fld">لطلبية (اختياري)<select className="sel" name="order_id"><Opts empty="—" list={(orders.data ?? []).map((o) => [o.id, `${o.code} — ${o.statement ?? ""}`])} /></select></label>
              </div>
              <Submit>حفظ</Submit>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}
