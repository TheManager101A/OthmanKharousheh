import Link from "next/link";
import { filterShips, orderMatch, withOrders } from "@/lib/ships";
import { dshow, ono } from "@/lib/format";
import { OrderSearch } from "@/components/order-search";
import { SHIP_SELECT, ShipmentsList, type Ship } from "@/components/shipments-list";
import { Money, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { db } from "@/lib/supabase/server";

type Coord = { order_id: string; appt_date: string; time_from: string; time_to: string; driver_name: string; driver_phone: string; price: number; shipment_id: string | null };

/** التوصيل للزبائن: أمين مخزن الداخل بينسّق كل طلبية (موعد، سائق، سعر النقل)، وبتتجمّع بنقلات حسب السائق واليوم، ولما تتسلّم بتتعلّم «تم التسليم». */
export default async function Deliveries({ searchParams }: { searchParams: Promise<{ q?: string; st?: string }> }) {
  const { q, st: stp } = await searchParams;
  const st = stp === "out" ? "out" : stp === "ships" ? "ships" : "ready";
  const me = await requireModule("inv2");
  const can = canEdit(me, "inv2") || me.role === "gm";
  const sb = await db();
  const [{ data: ships }, { data: stock }, { data: toFactory }, { data: coords }] = await Promise.all([
    sb.from("kh_shipments").select(SHIP_SELECT).eq("kind", "delivery").order("created_at", { ascending: false }).limit(80),
    sb.from("kh_orders_v").select("*").eq("location", "inside_wh").eq("cancelled", false).order("delivery_appt", { ascending: true, nullsFirst: false }),
    sb.from("kh_order_returns").select("order_id").eq("dest", "factory").is("arrived_factory_at", null),
    sb.from("kh_delivery_coord").select("order_id, appt_date, time_from, time_to, driver_name, driver_phone, price, shipment_id"),
  ]);
  const cm = new Map(((coords ?? []) as Coord[]).map((c) => [c.order_id, c]));
  const backToFactory = new Set((toFactory ?? []).map((x) => x.order_id));
  const allShips = await withOrders((ships ?? []) as unknown as Ship[]);
  const planOf = new Map(allShips.filter((s) => s.status === "plan").flatMap((s) => s.kh_shipment_orders.filter((x) => !x.returned_at).map((x) => [x.order_id, s.no] as const)));
  const ready = ((stock ?? []) as OrderRow[]).filter((o) => !backToFactory.has(o.id) && orderMatch(o, q));
  const found = filterShips(allShips, q);
  const waiting = found.filter((s) => s.status === "plan"), out = found.filter((s) => s.status !== "plan");
  const qs = q ? `&q=${encodeURIComponent(q)}` : "";
  const hm = (t?: string) => (t ? t.slice(0, 5) : "");
  return (
    <>
      <PageHead title="التوصيل من مخزن الداخل للزبائن" sub="اضغط على الطلبية ونسّق توصيلها: الموعد والسائق وسعر النقل. الطلبيات بتتجمّع بنقلة لكل سائق بكل يوم، ولما توصل للزبون اكبس «✓ تم التسليم» على الطلبية." />
      <OrderSearch q={q} hidden={{ st }} placeholder="ابحث برقم الطلبية لتعرف وين وصلت…" />
      <SubNav items={[
        { href: `?st=ready${qs}`, label: `📦 جاهزة للتوصيل (${ready.length})`, on: st === "ready" },
        { href: `?st=ships${qs}`, label: `⏳ نقلات لسا ما طلعت (${waiting.length})`, on: st === "ships" },
        { href: `?st=out${qs}`, label: `🚚 طلعت (${out.length})`, on: st === "out" },
      ]} />
      {st === "ready" ? (
        ready.length === 0 ? <div className="empty">{q ? "ما في طلبية بهالرقم بمخزن الداخل" : "ما في طلبيات بمخزن الداخل"}</div> : (
          <div className="card" style={{ padding: 10 }}>
            <div className="tw"><table>
              <thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>المدينة</th><th>موعد التسليم</th><th>السائق</th><th>سعر النقل</th><th>الحالة</th><th></th></tr></thead>
              <tbody>{ready.map((o) => { const c = cm.get(o.id), sno = planOf.get(o.id); return (
                <tr key={o.id}>
                  <td><Link href={`/inside/deliver/${o.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link></td>
                  <td>{o.statement}</td><td>{o.ship_name}<div className="sub num">{o.ship_phone ?? ""}</div></td><td>{o.ship_city ?? "—"}</td>
                  <td className="num">{c ? <>{dshow(c.appt_date)}<div className="sub">{hm(c.time_from)} – {hm(c.time_to)}</div></> : "—"}</td>
                  <td>{c ? <>{c.driver_name}<div className="sub num">{c.driver_phone}</div></> : "—"}</td>
                  <td>{c ? <Money v={c.price} /> : "—"}</td>
                  <td>{c && sno ? <Tag tone="ok">منسّقة · نقلة #{sno}</Tag> : <Tag tone="wn">بانتظار التنسيق</Tag>}</td>
                  <td><Link href={`/inside/deliver/${o.id}`} className={`btn sm${c ? "" : " pri"}`}>{c ? "✎ تعديل التنسيق" : "🚚 تنسيق التوصيل"}</Link></td>
                </tr>); })}</tbody>
            </table></div>
          </div>
        )
      ) : (
        <>
          {q && !found.length ? <div className="empty">ما في نقلة فيها هالطلبية</div> : null}
          <ShipmentsList ships={st === "out" ? out : waiting} canMove={can} canReceive={can} canReturn={can} canDeliver={can} coords={Object.fromEntries([...cm].map(([k, c]) => [k, `${dshow(c.appt_date)} ${hm(c.time_from)}–${hm(c.time_to)}`]))} />
        </>
      )}
    </>
  );
}
