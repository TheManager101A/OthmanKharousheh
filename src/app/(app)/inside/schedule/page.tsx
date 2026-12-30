import Link from "next/link";
import { setAppointment } from "@/app/(app)/delivery/actions";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { addDays, dshow, today, ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { orderMatch } from "@/lib/ships";
import { OrderSearch } from "@/components/order-search";

export default async function InsideSchedule({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const me = await requireModule("inv2");
  const ed = canEdit(me, "inv2") || canEdit(me, "deliv");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").in("location", ["inside_wh", "to_inside"]).eq("cancelled", false);
  const rows = ((data ?? []) as OrderRow[]).filter((o) => orderMatch(o, q)).map((o) => ({ ...o, when: o.delivery_appt ?? o.due_date })).sort((a, b) => ((a.when ?? "9") < (b.when ?? "9") ? -1 : 1));
  const t = today(), wk = addDays(t, 7);
  const groups: [string, typeof rows, string][] = [
    ["متأخرة عن موعدها", rows.filter((r) => r.when && r.when < t), "er"],
    ["اليوم", rows.filter((r) => r.when === t), "wn"],
    ["خلال 7 أيام", rows.filter((r) => r.when && r.when > t && r.when <= wk), "in"],
    ["لاحقاً", rows.filter((r) => r.when && r.when > wk), "mu"],
    ["بدون موعد", rows.filter((r) => !r.when), "mu"],
  ];
  return (
    <>
      <PageHead title="مواعيد التسليم للزبائن" sub="مرتبة حسب موعد التسليم اللي انحط من بداية الطلبية. بتقدر تثبّت موعد التسليم المتفق مع الزبون، وبعدها تجهّز نقلة التوصيل.">
        {ed ? <Link href="/delivery/customers" className="btn pri">🚚 تجهيز توصيل للزبائن</Link> : null}
      </PageHead>
      <OrderSearch q={q} />
      {rows.length === 0 ? <Empty>لا بضاعة بانتظار التسليم</Empty> : groups.filter((g) => g[1].length).map(([label, list, tone]) => (
        <div key={label} className="card">
          <div className="hd"><h2>{label}</h2><Tag tone={tone}>{list.length}</Tag></div>
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>العميل</th><th>الهاتف / العنوان</th><th>موعد الطلبية الأصلي</th><th>موعد التسليم المتفق</th><th>الباقي</th><th>الحالة</th></tr></thead>
            <tbody>{list.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/orders/${o.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{ono(o)}</Link><div className="sub">{o.statement}</div></td>
                <td>{o.ship_name}</td>
                <td><span className="num">{o.ship_phone ? <a href={`tel:${o.ship_phone}`}>{o.ship_phone}</a> : "—"}</span><div className="sub">{[o.ship_city, o.ship_address].filter(Boolean).join(" · ")}</div>{o.delivery_notes ? <div className="sub" style={{ color: "var(--wn)", fontWeight: 600 }}>🚚 {o.delivery_notes}</div> : null}</td>
                <td className="num">{dshow(o.due_date)}</td>
                <td>{ed ? (
                  <form action={setAppointment} className="fl" style={{ flexWrap: "nowrap" }}>
                    <input type="hidden" name="id" value={o.id} /><input className="inp" type="date" name="appt" defaultValue={o.delivery_appt ?? ""} style={{ height: 30, width: 140 }} /><button className="btn sm">حفظ</button>
                  </form>
                ) : dshow(o.delivery_appt)}</td>
                <td><Money v={o.remaining} className={o.remaining > 0 ? "late" : ""} /></td>
                <td>{o.location === "to_inside" ? <Tag tone="wn">بالطريق للمخزن</Tag> : <Tag tone="pu">بالمخزن</Tag>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      ))}
    </>
  );
}
