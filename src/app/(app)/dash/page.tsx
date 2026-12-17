import Link from "next/link";
import { DecisionButtons, OrderCenter, type CenterRow } from "@/components/order-center";
import { PageHead, Tag } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { addDays, fmt, today } from "@/lib/format";
import { DEPTS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { decide } from "../orders/actions";

export default async function Dashboard() {
  const me = await requireModule("dash");
  const sb = await db();
  const t = today();
  const year = t.slice(0, 4), monthStart = `${t.slice(0, 7)}-01`;
  const [o, dec, sold] = await Promise.all([
    sb.from("kh_orders_v").select("*").or(`sold.neq.yes,sale_date.gte.${monthStart}`).order("due_date", { ascending: true, nullsFirst: false }),
    sb.from("kh_decisions").select("*").eq("status", "pend").order("created_at"),
    sb.from("kh_orders").select("sale_price, sale_date").eq("sold", "yes").eq("cancelled", false).gte("sale_date", `${year}-01-01`),
  ]);
  const all = (o.data ?? []) as OrderRow[];
  const rows: CenterRow[] = all.map((x) => ({
    id: x.id, code: x.code, cust_name: x.cust_name, region: x.region, stage: x.stage, priority: x.priority, urgent: x.urgent,
    due_date: x.due_date, late: x.late, remaining: Number(x.remaining), sale_price: Number(x.sale_price), progress: x.progress, depts: x.depts ?? {}, statement: x.statement,
  }));
  const active = all.filter((x) => !["sold", "cancelled"].includes(x.stage));
  const months = Array.from({ length: 12 }, (_, i) => (sold.data ?? []).filter((x) => Number(x.sale_date!.slice(5, 7)) === i + 1).reduce((a, x) => a + Number(x.sale_price), 0));
  const mx = Math.max(...months, 1);
  const curM = Number(t.slice(5, 7));
  const deps = DEPTS.map((d) => {
    const l = active.filter((x) => d.key in (x.depts ?? {}));
    return { ...d, n: l.length, avg: l.length ? Math.round(l.reduce((a, x) => a + Number(x.depts[d.key]), 0) / l.length) : 0 };
  });
  const lastDay = new Date(Date.UTC(Number(year), curM, 0)).getUTCDate();

  return (
    <>
      <PageHead title="مركز إدارة الطلبيات" sub="تابع كل طلبية وانقلها بين المراحل ووزّعها على الأقسام من مكان واحد.">
        {canEdit(me, "orders") ? <Link href="/orders/new" className="btn pri">＋ طلبية جديدة</Link> : null}
      </PageHead>
      <OrderCenter rows={rows} today={t} weekEnd={addDays(t, 7)} monthEnd={`${t.slice(0, 7)}-${lastDay}`} monthSales={months[curM - 1]} canEdit={canEdit(me, "orders")} />
      <div className="grid g21">
        <div className="card">
          <div className="hd"><h2>قرارات بانتظارك</h2><Tag tone="wn">{(dec.data ?? []).length}</Tag></div>
          {(dec.data ?? []).length === 0 ? <div className="empty">لا توجد قرارات معلّقة ✓</div> : (dec.data ?? []).map((d) => (
            <div key={d.id} className="rowb" style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <div style={{ flex: "1 1 220px" }}><b style={{ fontSize: 14 }}>{d.title}</b><div className="sub">طلب من: {d.requested_by ?? "—"}</div></div>
              {canAppr(me, "dash") ? <DecisionButtons id={d.id} decideAction={decide} /> : <Tag tone="mu">عرض فقط</Tag>}
            </div>
          ))}
        </div>
        <div className="card">
          <h2>الأقسام — العبء الحالي</h2>
          {deps.map((d) => (
            <Link key={d.key} href={`/production?dept=${d.key}`} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <div className="rowb"><b style={{ fontSize: 13.5 }}>{d.label}</b><span className="sub">{d.n} طلبيات</span></div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ flex: 1, height: 8, borderRadius: 5, background: "#efe6d6", overflow: "hidden" }}><i style={{ display: "block", height: "100%", width: `${d.avg}%`, background: d.avg >= 100 ? "var(--ok)" : "var(--br)" }} /></div>
                <b className="num" style={{ fontSize: 12 }}>{d.avg}%</b>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <div className="card">
        <h2>المبيعات الشهرية {year} (₪)</h2>
        <div className="bars">{months.map((v, i) => <div key={i} title={`${i + 1}: ${fmt(v)} ₪`} style={{ height: `${Math.max(2, (v / mx) * 100)}%`, background: i + 1 === curM ? "var(--wal)" : undefined }} />)}</div>
        <div className="rowb sub">{months.map((_, i) => <span key={i}>{i + 1}</span>)}</div>
      </div>
    </>
  );
}
