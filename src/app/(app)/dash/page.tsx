import Link from "next/link";
import { Kpi, Money, PageHead, StageTag, Tag } from "@/components/ui";
import { canEdit, canView, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { addDays, dshow, today } from "@/lib/format";
import { STAGES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Dashboard() {
  const me = await requireModule("dash");
  const sb = await db();
  const t = today();
  const monthStart = `${t.slice(0, 7)}-01`;
  const [o, tk, mats] = await Promise.all([
    sb.from("kh_orders_v").select("*").eq("cancelled", false).or(`sold.neq.yes,sale_date.gte.${monthStart}`),
    canView(me, "support") ? sb.from("kh_tickets").select("id, priority, status").in("status", ["new", "in_progress", "waiting"]) : Promise.resolve({ data: null }),
    canView(me, "inv") ? sb.from("kh_materials").select("qty, min_qty").eq("active", true) : Promise.resolve({ data: null }),
  ]);
  const all = (o.data ?? []) as OrderRow[];
  const active = all.filter((x) => x.sold !== "yes");
  const late = active.filter((x) => x.late);
  const soldMonth = all.filter((x) => x.sold === "yes" && x.sale_date && x.sale_date >= monthStart);
  const waitingWh = active.filter((x) => x.mfg_ready === "yes" && !x.wh_received_at && x.loaded !== "yes");
  const week = active.filter((x) => x.loaded !== "yes" && x.due_date && x.due_date >= t && x.due_date <= addDays(t, 7)).sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1));
  const low = (mats.data ?? []).filter((m) => Number(m.qty) < Number(m.min_qty)).length;
  const byStage = STAGES.filter((s) => !["sold", "cancelled"].includes(s.key)).map((s) => ({ ...s, n: active.filter((x) => x.stage === s.key).length }));
  const mx = Math.max(...byStage.map((s) => s.n), 1);
  const showMoney = canView(me, "fin") || canView(me, "orders");

  return (
    <>
      <PageHead title={`أهلاً ${me.name}`} sub="ملخص سريع لحالة الطلبيات والمنجرة والمخازن اليوم. اضغط على أي رقم لفتح التفاصيل.">
        {canEdit(me, "orders") ? <Link href="/orders/new" className="btn pri">＋ طلبية جديدة</Link> : null}
      </PageHead>
      <div className="kpis">
        <Kpi label="طلبيات نشطة" value={active.length} href="/orders" />
        <Kpi label="متأخرة عن موعدها" value={late.length} href="/dash/alerts" alert={late.length > 0} />
        <Kpi label="مستعجلة" value={active.filter((x) => x.urgent).length} href="/orders?urgent=1" />
        <Kpi label="بانتظار القماش" value={active.filter((x) => x.stage === "fabric_wait").length} href="/orders/fabric" />
        <Kpi label="جاهزة بانتظار المخزن" value={waitingWh.length} href={canView(me, "inv") ? "/warehouse" : undefined} />
        {tk.data ? <Kpi label="تذاكر دعم مفتوحة" value={tk.data.length} href="/support" alert={tk.data.some((x) => x.priority === "u")} /> : null}
        {mats.data ? <Kpi label="مواد تحت الحد الأدنى" value={low} href="/warehouse/materials?low=1" alert={low > 0} /> : null}
        {showMoney ? <Kpi label="مبيعات هذا الشهر" value={<Money v={soldMonth.reduce((a, x) => a + Number(x.sale_price), 0)} />} hint={`${soldMonth.length} طلبية`} href={canView(me, "fin") ? "/finance" : undefined} /> : null}
        {showMoney ? <Kpi label="متبقي على الطلبيات النشطة" value={<Money v={active.reduce((a, x) => a + Number(x.remaining), 0)} />} /> : null}
      </div>
      <div className="grid g21">
        <div className="card">
          <div className="hd"><h2>التسليمات خلال 7 أيام</h2><Link href={canView(me, "inv") ? "/warehouse/outgoing" : "/orders"} className="btn sm">الكل</Link></div>
          {week.length === 0 ? <span className="sub">لا تسليمات قريبة</span> : (
            <div className="tw"><table><thead><tr><th>الموعد</th><th>الطلبية</th><th>الزبون</th><th>المرحلة</th><th>بالمخزن؟</th></tr></thead><tbody>
              {week.map((x) => <tr key={x.id}><td className="num">{dshow(x.due_date)}</td><td><Link href={`/orders/${x.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{x.code}</Link> <span className="sub">{x.statement}</span></td><td>{x.cust_name}</td><td><StageTag stage={x.stage} /></td><td>{x.wh_received_at ? <Tag tone="ok">نعم</Tag> : <Tag tone="wn">لا</Tag>}</td></tr>)}
            </tbody></table></div>
          )}
        </div>
        <div className="card">
          <h2>الطلبيات حسب المرحلة</h2>
          {byStage.map((s) => (
            <Link key={s.key} href={`/orders?stage=${s.key}`} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div className="rowb"><b style={{ fontSize: 13.5 }}>{s.label}</b><span className="sub">{s.n}</span></div>
              <div style={{ height: 8, borderRadius: 5, background: "#efe6d6", overflow: "hidden" }}><i style={{ display: "block", height: "100%", width: `${(s.n / mx) * 100}%`, background: "var(--br)", borderRadius: 5 }} /></div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
