import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, InfoList, Money, Opts, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { supplierFabricLines } from "@/lib/data";
import { PURCHASE_KINDS, SUPPLIER_KINDS, supplierKind } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { saveFabricLine, toggleSupplier, updateSupplier } from "../../actions";

export default async function SupplierView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const me = await requireModule("fin");
  const { id } = await params;
  const sp = await searchParams;
  const okD = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const from = okD(sp.from), to = okD(sp.to);
  const sb = await db();
  const [{ data: s }, { data: p }, fab] = await Promise.all([
    sb.from("kh_suppliers").select("*").eq("id", id).maybeSingle(),
    sb.from("kh_purchases").select("id, no, bought_on, kind, description, amount, paid").eq("supplier_id", id).order("bought_on", { ascending: false }),
    supplierFabricLines(id, from, to),
  ]);
  if (!s) notFound();
  const rows = p ?? [];
  const total = rows.reduce((a, x) => a + Number(x.amount), 0), paid = rows.reduce((a, x) => a + Number(x.paid), 0);
  const ed = canEdit(me, "fin");
  const live = fab.filter((l) => !l.cancelled);
  const fabTotal = live.reduce((a, l) => a + l.cost, 0);
  const noPrice = live.filter((l) => !l.cost).length;
  const qs = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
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
                <label className="fld full">رقم الواتساب<input className="inp" name="whatsapp" dir="ltr" defaultValue={s.whatsapp ?? ""} placeholder="مثال: 0599123456" /></label>
                <label className="fld full">العنوان<input className="inp" name="address" defaultValue={s.address ?? ""} /></label>
                <label className="fld full">ملاحظات<input className="inp" name="notes" defaultValue={s.notes ?? ""} /></label>
              </div>
              <Submit>حفظ</Submit>
            </ActionForm>
            <form action={toggleSupplier}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="active" value={String(!s.active)} /><button className="btn">{s.active ? "إيقاف المورد" : "تفعيل المورد"}</button></form>
          </div>
        ) : null}
      </div>
      <div className="card">
        <div className="hd"><h2>🧵 طلبيات القماش من هالمورد</h2>
          <Link href={`/finance/suppliers/${s.id}/statement${qs ? `?${qs}` : ""}`} className="btn gold">🖨 كشف حساب المورد</Link>
        </div>
        <span className="sub" style={{ textAlign: "start" }}>كل قماش بينطلب من هالمورد بأي طلبية بيظهر هون تلقائي بتاريخ طلبه وكميته وسعره. بتقدر تعدّل السعر والكمية والتاريخ من هون أو من تعديل الطلبية.</span>
        <form method="get" className="filters">
          <label className="fld">من تاريخ<input className="inp" type="date" name="from" defaultValue={from ?? ""} /></label>
          <label className="fld">لتاريخ<input className="inp" type="date" name="to" defaultValue={to ?? today()} /></label>
          {from || to ? <Link href={`/finance/suppliers/${s.id}`} className="btn">كل الفترات</Link> : null}
        </form>
        <div className="grid g3">
          <div className="rowb" style={{ background: "var(--side)", borderRadius: 10, padding: "8px 12px" }}><b>عدد الطلبيات</b><b className="num">{new Set(live.map((l) => l.order_id)).size}</b></div>
          <div className="rowb" style={{ background: "var(--side)", borderRadius: 10, padding: "8px 12px" }}><b>سطور القماش</b><b className="num">{live.length}</b></div>
          <div className="rowb" style={{ background: "var(--side)", borderRadius: 10, padding: "8px 12px" }}><b>المجموع</b><Money v={fabTotal} /></div>
        </div>
        {noPrice ? <span className="sub" style={{ color: "var(--wn)", fontWeight: 600, textAlign: "start" }}>⚠ في {noPrice} طلبية قماش بدون سعر — عبّي سعرها عشان يطلع الكشف صحيح.</span> : null}
        {fab.length === 0 ? <Empty>ما في طلبيات قماش من هالمورد بهالفترة</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>التاريخ</th><th>الطلبية</th><th>الوسيط</th><th>القماش</th><th>الكمية</th><th>السعر ₪</th><th>الحالة</th>{ed ? <th></th> : null}</tr></thead>
            <tbody>{fab.map((l) => (
              <tr key={l.id} style={{ opacity: l.cancelled ? 0.5 : 1 }}>
                {ed ? (<>
                  <td><input form={`fl-${l.id}`} className="inp num" type="date" name="order_date" defaultValue={l.date} style={{ minWidth: 140 }} /></td>
                  <td><Link href={`/orders/${l.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{l.code}</Link></td>
                  <td>{l.cust_name ?? "—"}<div className="sub">{l.statement}</div></td><td><b>{l.fabric_name}</b></td>
                  <td><input form={`fl-${l.id}`} className="inp" name="qty" defaultValue={l.qty ?? ""} placeholder="الكمية" style={{ minWidth: 90 }} /></td>
                  <td><input form={`fl-${l.id}`} className="inp num" type="number" min="0" step="any" name="cost" defaultValue={l.cost || ""} placeholder="السعر" style={{ minWidth: 90 }} /></td>
                  <td>{l.cancelled ? <Tag tone="mu">ملغية</Tag> : l.received || l.available === "yes" ? <Tag tone="ok">وصل</Tag> : <Tag tone="wn">لسا ما وصل</Tag>}</td>
                  <td><form id={`fl-${l.id}`} action={saveFabricLine}><input type="hidden" name="id" value={l.id} /><button className="btn sm pri">حفظ</button></form></td>
                </>) : (<>
                  <td className="num">{dshow(l.date)}</td><td><Link href={`/orders/${l.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{l.code}</Link></td>
                  <td>{l.cust_name ?? "—"}<div className="sub">{l.statement}</div></td><td><b>{l.fabric_name}</b></td><td>{l.qty ?? "—"}</td><td><Money v={l.cost} /></td>
                  <td>{l.cancelled ? <Tag tone="mu">ملغية</Tag> : l.received || l.available === "yes" ? <Tag tone="ok">وصل</Tag> : <Tag tone="wn">لسا ما وصل</Tag>}</td>
                </>)}
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
