import { blockWh } from "@/lib/auth";
import Link from "next/link";
import { StageMover } from "@/components/stage-mover";
import { Empty, Money, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, ono } from "@/lib/format";
import { STAGES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Board({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  await blockWh();
  const me = await requireModule("orders");
  const ed = canEdit(me, "orders");
  const sp = await searchParams;
  const cur = STAGES.some((s) => s.key === sp.stage) ? sp.stage! : "new";
  const sb = await db();
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const { data } = await sb.from("kh_orders_v").select("*").or(`stage.neq.sold,sale_date.gte.${since}`).order("due_date", { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  const list = rows.filter((r) => r.stage === cur);
  const curStage = STAGES.find((s) => s.key === cur)!;
  return (
    <>
      <PageHead title="لوحة المراحل" sub="اضغط على أي مرحلة لتشوف الطلبيات اللي فيها، وانقل كل طلبية لمرحلتها الصحيحة. النقل بيحدّث خانات الحالة (جاهزة التصنيع، التحميل، البيع…) تلقائياً. المباعة آخر 30 يوم فقط." />
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
        {STAGES.map((s) => {
          const n = rows.filter((r) => r.stage === s.key).length;
          return (
            <Link key={s.key} href={`/orders/board?stage=${s.key}`} className="kpi" style={cur === s.key ? { borderColor: "var(--br)", background: "#fbf3e2", boxShadow: "0 0 0 3px rgba(184,137,63,.15)" } : undefined}>
              <span>{s.label}</span><b>{n}</b><small>{rows.filter((r) => r.stage === s.key && r.late).length ? `${rows.filter((r) => r.stage === s.key && r.late).length} متأخرة` : "اضغط للعرض"}</small>
            </Link>
          );
        })}
      </div>
      <div className="card">
        <div className="hd"><h2>{curStage.label}</h2><Tag tone={curStage.tone}>{list.length} طلبية</Tag></div>
        {list.length === 0 ? <Empty>لا يوجد طلبيات في هذه المرحلة</Empty> : (
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))" }}>
            {list.map((o) => (
              <div key={o.id} style={{ background: "#fff", border: "1px solid var(--bd)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="rowb"><Link href={`/orders/${o.id}`}><b className="num" style={{ color: "var(--br)" }}>{ono(o)}</b></Link>{o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}</div>
                <b style={{ fontSize: 14 }}>{o.statement}</b>
                <span className="sub">{o.cust_name ?? "—"}{o.cust_phone ? ` · ${o.cust_phone}` : ""}</span>
                <div className="rowb"><span className={`sub num${o.late ? " late" : ""}`}>{o.due_date ? `التسليم ${dshow(o.due_date)}` : "بدون موعد"}</span><Money v={o.sale_price} className="sub" /></div>
                {ed ? <StageMover id={o.id} stage={o.stage} /> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
