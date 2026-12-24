import Link from "next/link";
import { DeptProgress } from "@/components/dept-progress";
import { Empty, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { DEPTS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

/** Four stations: النجارة، القصيص، الخياطة، تم تجهيزها للنقل. Every order still in the workshop shows in each station. */
export default async function Production({ searchParams }: { searchParams: Promise<{ dept?: string; done?: string }> }) {
  const me = await requireModule("prod");
  const sp = await searchParams;
  const ed = canEdit(me, "prod") || canEdit(me, "orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("cancelled", false).eq("approved", true).in("location", ["factory", "company_wh"]).neq("sold", "yes").order("due_date", { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  const shown = sp.dept ? DEPTS.filter((d) => d.key === sp.dept) : DEPTS;
  const pg = (o: OrderRow, k: string) => Number(o.depts?.[k] ?? 0);
  return (
    <>
      <PageHead title="الإنتاج ونقاط العمل" sub="كل طلبية بالمنجرة بتظهر بالمحطات الأربع. لما تكمل النجارة بتصير «جاهزة الخشب»، والقصيص والخياطة «جاهزة القماش»، ولما تتعلّم «تم تجهيزها للنقل» بتصير «جاهزة التصنيع» وبتظهر للنقل.">
        <div className="fl">
          <Link href={`/production${sp.done ? "?done=1" : ""}`} className={`pill${!sp.dept ? " on" : ""}`}>كل المحطات</Link>
          {DEPTS.map((d) => <Link key={d.key} href={`/production?dept=${d.key}${sp.done ? "&done=1" : ""}`} className={`pill${sp.dept === d.key ? " on" : ""}`}>{d.label}</Link>)}
          <Link href={`/production?${sp.dept ? `dept=${sp.dept}&` : ""}${sp.done ? "" : "done=1"}`} className={`pill${sp.done ? " on" : ""}`}>إظهار المكتملة</Link>
        </div>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${shown.length === 1 ? 420 : 260}px, 1fr))` }}>
        {shown.map((d) => {
          const l = rows.filter((o) => sp.done || pg(o, d.key) < 100);
          const done = rows.filter((o) => pg(o, d.key) >= 100).length;
          return (
            <div key={d.key} className="card" style={{ alignSelf: "start" }}>
              <div className="rowb"><h2>{d.label}</h2><span className="acts"><Tag tone="mu">{rows.length - done} قيد العمل</Tag>{done ? <Tag tone="ok">{done} مكتملة</Tag> : null}</span></div>
              {l.length === 0 ? <Empty>لا طلبيات</Empty> : l.map((o) => (
                <div key={o.id} style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 10, display: "flex", flexDirection: "column", gap: 7, background: "#fff" }}>
                  <div className="rowb">
                    <Link href={`/orders/${o.id}`}><b className="num" style={{ fontSize: 13, color: "var(--br)" }}>{o.code}</b><div className="sub">{o.statement} · {o.cust_name}</div></Link>
                    {o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}
                  </div>
                  <span className={`sub num${o.late ? " late" : ""}`} style={{ textAlign: "start" }}>التسليم {dshow(o.due_date)}{o.stage === "fabric_wait" ? " · بانتظار القماش" : ""}</span>
                  <DeptProgress orderId={o.id} dept={d.key} value={pg(o, d.key)} editable={ed} />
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
