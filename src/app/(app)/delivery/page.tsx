import Link from "next/link";
import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Empty, Opts, PageHead, Tag, TripTag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { createTrip, deleteTrip, setTripStatus } from "./actions";

export default async function Trips() {
  const me = await requireModule("deliv");
  const ed = canEdit(me, "deliv");
  const sb = await db();
  const [tr, v, ready] = await Promise.all([
    sb.from("kh_trips").select("*, kh_vehicles(name, driver, plate), kh_trip_orders(order_id)").order("trip_date", { ascending: false }).limit(60),
    sb.from("kh_vehicles").select("*").eq("active", true).order("name"),
    sb.from("kh_orders_v").select("*").eq("mfg_ready", "yes").neq("loaded", "yes").eq("cancelled", false).order("due_date", { nullsFirst: false }),
  ]);
  const trips = tr.data ?? [];
  const allIds = [...new Set(trips.flatMap((t) => (t.kh_trip_orders as { order_id: string }[]).map((x) => x.order_id)))];
  const { data: od } = allIds.length ? await sb.from("kh_orders_v").select("id, code, statement, cust_name, cust_phone, cust_city, cust_address").in("id", allIds) : { data: [] };
  const om = new Map((od ?? []).map((o) => [o.id, o]));
  const busy = new Set(trips.filter((t) => t.status !== "done").flatMap((t) => (t.kh_trip_orders as { order_id: string }[]).map((x) => x.order_id)));
  const free = ((ready.data ?? []) as OrderRow[]).filter((o) => !busy.has(o.id));

  return (
    <>
      <PageHead title="رحلات التوصيل" sub="جهّز رحلة من الطلبيات الجاهزة، وعند «انطلاق» بتتعلّم الطلبيات «مُحمّلة» تلقائياً في سجل الطلبيات." />
      {ed ? (
        <details className="card" open={free.length > 0}><summary style={{ cursor: "pointer", fontWeight: 700 }}>＋ رحلة جديدة ({free.length} طلبية جاهزة)</summary>
          <ActionForm action={createTrip} resetOnOk>
            <div className="frm">
              <label className="fld">المركبة<select className="sel" name="vehicle_id"><Opts list={(v.data ?? []).map((x) => [x.id, `${x.name}${x.driver ? ` — ${x.driver}` : ""}`])} /></select></label>
              <label className="fld">التاريخ<input className="inp" type="date" name="trip_date" defaultValue={today()} /></label>
              <label className="fld">ملاحظة<input className="inp" name="note" /></label>
            </div>
            {free.length === 0 ? <Empty>لا طلبيات جاهزة غير مخصصة لرحلة</Empty> : free.map((o) => (
              <label key={o.id} className="chk"><input type="checkbox" name="order" value={o.id} /> <b className="num">{o.code}</b> {o.statement} <span className="sub">· {o.cust_name} · {o.cust_city ?? ""} · التسليم {dshow(o.due_date)}</span>{o.wh_received_at ? null : <Tag tone="wn">لسا بالمنجرة</Tag>}</label>
            ))}
            <Submit>إنشاء الرحلة</Submit>
          </ActionForm>
        </details>
      ) : null}
      {trips.length === 0 ? <Empty>لا رحلات بعد</Empty> : trips.map((t) => {
        const veh = t.kh_vehicles as { name: string; driver: string | null; plate: string | null } | null;
        const list = (t.kh_trip_orders as { order_id: string }[]).map((x) => om.get(x.order_id)).filter(Boolean);
        return (
          <div key={t.id} className="card">
            <div className="hd">
              <h2>رحلة #{t.no} · {veh?.name ?? "—"} <span className="sub">{veh?.driver ?? ""} {veh?.plate ? `· ${veh.plate}` : ""}</span></h2>
              <span className="acts"><span className="num sub">{dshow(t.trip_date)}</span><TripTag s={t.status} />
                {ed && t.status === "plan" ? <form action={setTripStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value="road" /><button className="btn sm pri">🚚 انطلاق</button></form> : null}
                {ed && t.status === "road" ? <form action={setTripStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value="done" /><button className="btn sm gold">✓ تم التسليم</button></form> : null}
                {ed && t.status === "plan" ? <form action={deleteTrip}><input type="hidden" name="id" value={t.id} /><ConfirmButton message="حذف الرحلة؟">✕</ConfirmButton></form> : null}
              </span>
            </div>
            {t.note ? <span className="sub">{t.note}</span> : null}
            <div className="tw"><table><thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>الهاتف</th><th>العنوان</th></tr></thead><tbody>
              {list.map((o) => <tr key={o!.id}><td><Link href={`/orders/${o!.id}`} className="num" style={{ fontWeight: 700 }}>{o!.code}</Link></td><td>{o!.statement}</td><td>{o!.cust_name}</td><td className="num">{o!.cust_phone ? <a href={`tel:${o!.cust_phone}`}>{o!.cust_phone}</a> : "—"}</td><td className="sub">{[o!.cust_city, o!.cust_address].filter(Boolean).join(" · ")}</td></tr>)}
            </tbody></table></div>
          </div>
        );
      })}
    </>
  );
}
