import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Money, PageHead, Tag } from "@/components/ui";
import { saveCoord } from "@/app/(app)/delivery/actions";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, ono, today } from "@/lib/format";
import { richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";

/** صفحة تنسيق توصيل طلبية للزبون: كل تفاصيلها + موعد التسليم والسائق وسعر النقل. */
export default async function CoordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireModule("inv2");
  const can = canEdit(me, "inv2") || me.role === "gm";
  const sb = await db();
  const [{ data: ord }, { data: c }, { data: items }] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle(),
    sb.from("kh_delivery_coord").select("*").eq("order_id", id).maybeSingle(),
    sb.from("kh_order_items").select("name, spec, qty").eq("order_id", id).eq("kind", "item").order("sort"),
  ]);
  if (!ord) notFound();
  const o = ord as OrderRow;
  const t = today();
  const row = (l: string, v: React.ReactNode) => <div className="co-r"><span>{l}</span><b>{v || "—"}</b></div>;
  return (
    <>
      <PageHead title={`تنسيق توصيل الطلبية ${ono(o)}`} sub="عبّي تفاصيل التنسيق (كل الخانات إلزامية). بعد الحفظ بتنضاف لنقلة السائق بنفس اليوم وبيوصل تقرير للمدير بالمحادثة.">
        <Link href="/inside/deliver" className="btn">رجوع</Link>
      </PageHead>
      <div className="co-grid">
        <div className="card">
          <div className="hd"><h2>تفاصيل الطلبية</h2>{o.location === "inside_wh" ? <Tag tone="ok">بمخزن الداخل</Tag> : <Tag tone="wn">{o.location === "delivered" ? "انسلّمت" : "مش بمخزن الداخل"}</Tag>}</div>
          {row("رقم الطلبية", <span className="num">{ono(o)}</span>)}
          {row("رمز المصنع", <span className="num">{o.code}</span>)}
          {row("البيان", o.statement)}
          {row("الوسيط", o.cust_name)}
          {row("الزبون", o.ship_name)}
          {row("هاتف الزبون", <span className="num" dir="ltr">{[o.ship_phone, o.end_phone2].filter(Boolean).join(" / ")}</span>)}
          {row("المدينة", o.ship_city)}
          {row("العنوان", o.ship_address)}
          {o.end_location ? row("الموقع", <a href={o.end_location} target="_blank" rel="noopener">📍 فتح الموقع</a>) : null}
          {row("عدد القطع", o.qty ? <span className="num">{o.qty}</span> : null)}
          {row("موعد التسليم بالطلبية", <span className="num">{dshow(o.due_date)}</span>)}
          {row("المتبقي على الطلبية", <Money v={o.remaining} />)}
          {(items ?? []).length ? <div className="co-box"><b>الخيارات</b>{(items ?? []).map((x, i) => <div key={i}>• {x.name}{x.spec ? ` — ${x.spec}` : ""}{x.qty ? ` × ${x.qty}` : ""}</div>)}</div> : null}
          {richText(o.details) ? <div className="co-box"><b>التفاصيل</b>{richText(o.details)}</div> : null}
          {o.delivery_notes ? <div className="co-box"><b>ملاحظات التوصيل</b>{o.delivery_notes}</div> : null}
        </div>
        <div className="card">
          <div className="hd"><h2>🚚 تنسيق التوصيل</h2>{c ? <span className="sub">آخر تعديل: {c.updated_by_name}</span> : null}</div>
          {!can ? <div className="empty">للعرض فقط</div> : o.location !== "inside_wh" ? <div className="empty">الطلبية مش بمخزن الداخل — ما بتتنسّق</div> : (
            <ActionForm action={saveCoord}>
              <input type="hidden" name="order_id" value={o.id} />
              <div className="frm">
                <label className="fld full">تاريخ التسليم *<input className="inp" type="date" name="appt_date" required min={t} defaultValue={c?.appt_date ?? ""} /><span className="sub">ما بتقدر تختار تاريخ قبل اليوم.</span></label>
                <label className="fld">اسم السائق *<input className="inp" name="driver_name" required defaultValue={c?.driver_name ?? ""} placeholder="اسم السائق…" /></label>
                <label className="fld">هاتف السائق *<input className="inp num" name="driver_phone" required dir="ltr" inputMode="numeric" pattern="0[0-9]{9}" maxLength={10} defaultValue={c?.driver_phone ?? ""} placeholder="0501234567" title="10 أرقام بالزبط" /><span className="sub">بالزبط 10 أرقام (مثلاً 0501234567).</span></label>
                <label className="fld">وقت البداية *<input className="inp" type="time" name="time_from" required defaultValue={c?.time_from?.slice(0, 5) ?? ""} /></label>
                <label className="fld">وقت النهاية *<input className="inp" type="time" name="time_to" required defaultValue={c?.time_to?.slice(0, 5) ?? ""} /><span className="sub">لازم يكون بعد وقت البداية.</span></label>
                <label className="fld">سعر النقل ₪ *<input className="inp num" type="number" name="price" required min={0} step="any" defaultValue={c?.price ?? ""} /><span className="sub">بينضاف على حساب الزبون.</span></label>
                <label className="fld full">ملاحظات<input className="inp" name="notes" defaultValue={c?.notes ?? ""} placeholder="مثال: اتصل قبل بنص ساعة" /></label>
              </div>
              <div className="acts"><Submit>{c ? "حفظ التعديل" : "تأكيد التنسيق"}</Submit></div>
            </ActionForm>
          )}
        </div>
      </div>
    </>
  );
}
