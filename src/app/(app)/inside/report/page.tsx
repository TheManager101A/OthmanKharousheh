import Link from "next/link";
import { Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { addDays, dshow, ono, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** تقرير التوصيل للإدارة: كل التنسيقات حسب اليوم، ومين انسلّم. */
export default async function DeliveryReport({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireModule("inv2");
  const sp = await searchParams;
  const t = today();
  const from = sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : t;
  const to = sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? sp.to : addDays(t, 7);
  const sb = await db();
  const { data: cs } = await sb.from("kh_delivery_coord").select("*").gte("appt_date", from).lte("appt_date", to).order("appt_date").order("time_from");
  const ids = (cs ?? []).map((c) => c.order_id);
  const { data: os } = ids.length ? await sb.from("kh_orders_v").select("id, code, dealer_ref, statement, ship_name, ship_phone, ship_city, location, delivered_at").in("id", ids) : { data: [] };
  const om = new Map((os ?? []).map((o) => [o.id, o]));
  const days = [...new Set((cs ?? []).map((c) => c.appt_date as string))];
  const hm = (x: string) => x?.slice(0, 5);
  return (
    <>
      <PageHead title="📋 تقرير التوصيل" sub="كل طلبيات التوصيل المنسّقة حسب اليوم: الموعد والسائق وسعر النقل وحالة التسليم.">
        <form method="get" className="fl noprint">
          <label className="fl" style={{ gap: 4 }}>من<input className="inp" type="date" name="from" defaultValue={from} style={{ height: 32 }} /></label>
          <label className="fl" style={{ gap: 4 }}>لـ<input className="inp" type="date" name="to" defaultValue={to} style={{ height: 32 }} /></label>
        </form>
      </PageHead>
      {days.length === 0 ? <div className="empty">ما في توصيلات منسّقة بهالفترة</div> : days.map((d) => {
        const list = (cs ?? []).filter((c) => c.appt_date === d);
        const done = list.filter((c) => om.get(c.order_id)?.location === "delivered").length;
        return (
          <div key={d} className="card">
            <div className="hd"><h2 className="num">{dshow(d)}{d === t ? " · اليوم" : ""}</h2><span className="acts"><Tag tone="mu">{list.length} طلبية</Tag><Tag tone="ok">{done} انسلّمت</Tag><b><Money v={list.reduce((a, c) => a + Number(c.price), 0)} /></b></span></div>
            <div className="tw"><table>
              <thead><tr><th>الوقت</th><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>المدينة</th><th>السائق</th><th>سعر النقل</th><th>الحالة</th><th>ملاحظات</th></tr></thead>
              <tbody>{list.map((c) => { const o = om.get(c.order_id); return (
                <tr key={c.order_id}>
                  <td className="num">{hm(c.time_from)} – {hm(c.time_to)}</td>
                  <td><Link href={`/inside/deliver/${c.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link></td>
                  <td>{o?.statement}</td><td>{o?.ship_name}<div className="sub num">{o?.ship_phone ?? ""}</div></td><td>{o?.ship_city ?? "—"}</td>
                  <td>{c.driver_name}<div className="sub num">{c.driver_phone}</div></td>
                  <td><Money v={c.price} /></td>
                  <td>{o?.location === "delivered" ? <Tag tone="ok">✓ تم التسليم</Tag> : o?.location === "to_customer" ? <Tag tone="in">بالطريق</Tag> : <Tag tone="wn">بانتظار</Tag>}</td>
                  <td className="wrap">{c.notes ?? "—"}</td>
                </tr>); })}</tbody>
            </table></div>
          </div>
        );
      })}
    </>
  );
}
