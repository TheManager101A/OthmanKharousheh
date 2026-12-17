import Link from "next/link";
import { DeptProgress } from "@/components/dept-progress";
import { Empty, PageHead, PrioTag, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { DEPTS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Production({ searchParams }: { searchParams: Promise<{ dept?: string }> }) {
  const me = await requireModule("prod");
  const { dept } = await searchParams;
  const ed = canEdit(me, "prod") || canEdit(me, "orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").not("stage", "in", "(sold,cancelled,loaded)").order("due_date", { ascending: true, nullsFirst: false });
  const rows = ((data ?? []) as OrderRow[]).filter((o) => Object.keys(o.depts ?? {}).length);
  const shown = dept ? DEPTS.filter((d) => d.key === dept) : DEPTS;
  return (
    <>
      <PageHead title="الإنتاج ونقاط العمل" sub="تقدّم كل طلبية داخل كل قسم — حدّث التقدم مباشرة. لما تكتمل أقسام النجارة/الدهان بتصير «جاهزة الخشب»، والتنجيد/الخياطة «جاهزة القماش»، وكل الأقسام «جاهزة التصنيع» تلقائياً.">
        <div className="fl">
          <Link href="/production" className={`pill${!dept ? " on" : ""}`}>كل الأقسام</Link>
          {DEPTS.map((d) => <Link key={d.key} href={`/production?dept=${d.key}`} className={`pill${dept === d.key ? " on" : ""}`}>{d.label}</Link>)}
        </div>
      </PageHead>
      <div className="grid g3">
        {shown.map((d) => {
          const l = rows.filter((o) => d.key in o.depts && Number(o.depts[d.key]) < 100);
          const done = rows.filter((o) => d.key in o.depts && Number(o.depts[d.key]) >= 100).length;
          return (
            <div key={d.key} className="card">
              <div className="rowb"><h2>{d.label}</h2><span className="acts"><Tag tone="mu">{l.length} قيد العمل</Tag>{done ? <Tag tone="ok">{done} مكتملة</Tag> : null}</span></div>
              {l.length === 0 ? <Empty>لا طلبيات</Empty> : l.map((o) => (
                <div key={o.id} style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 10, display: "flex", flexDirection: "column", gap: 7, background: "#fff" }}>
                  <div className="rowb">
                    <Link href={`/orders/${o.id}`}><b className="num" style={{ fontSize: 13 }}>{o.code}</b><div className="sub">{o.statement} · {o.cust_name}</div></Link>
                    <span className="acts"><PrioTag p={o.priority} />{o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}</span>
                  </div>
                  <span className={`sub num${o.late ? " late" : ""}`} style={{ textAlign: "start" }}>التسليم {dshow(o.due_date)}</span>
                  <DeptProgress orderId={o.id} dept={d.key} value={Number(o.depts[d.key])} editable={ed} />
                  <Link href={`/production/ticket/${o.id}?dept=${d.key}`} className="btn sm">🎫 تذكرة عمل</Link>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
