import Link from "next/link";
import { Empty, PageHead, StageTag, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow, ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { orderMatch } from "@/lib/ships";
import { OrderSearch } from "@/components/order-search";

type St = { key: string; label: string; hint: string; done: (o: OrderRow) => boolean; applies: (o: OrderRow) => boolean };
const hasFabric = (o: OrderRow) => !!o.fabric_name || !!o.cutter_details;

/** الإنتاج: عرض بس. حالة كل محطة جاية من سجل الطلبيات (جاهزة الخشب / جاهزة القماش / جاهزة التصنيع) — التعديل من الطلبيات. */
const STATIONS: St[] = [
  { key: "carp", label: "🪚 النجارة", hint: "بتكمل لما تتعلّم «جاهزة الخشب»", done: (o) => o.wood_ready === "yes", applies: () => true },
  { key: "uph", label: "✂️ القصيص", hint: "بتكمل لما تتعلّم «جاهزة القماش»", done: (o) => o.fabric_ready === "yes", applies: hasFabric },
  { key: "mfg", label: "🛠 التصنيع", hint: "بتكمل لما تتعلّم «جاهزة التصنيع»", done: (o) => o.mfg_ready === "yes", applies: () => true },
  { key: "ready", label: "🚚 جاهزة للنقل", hint: "لحالها لما تكون جاهزة خشب وقماش وتصنيع", done: (o) => o.progress >= 100, applies: () => true },
];

export default async function Production({ searchParams }: { searchParams: Promise<{ dept?: string; done?: string; q?: string }> }) {
  await requireModule("prod");
  const sp = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("cancelled", false).eq("approved", true).in("location", ["factory", "company_wh"]).neq("sold", "yes").neq("loaded", "yes").order("due_date", { ascending: true, nullsFirst: false });
  const rows = ((data ?? []) as OrderRow[]).filter((o) => orderMatch(o, sp.q));
  const shown = sp.dept ? STATIONS.filter((d) => d.key === sp.dept) : STATIONS;
  const Flag = ({ on, l }: { on: boolean; l: string }) => <Tag tone={on ? "ok" : "mu"}>{on ? "✓" : "…"} {l}</Tag>;
  return (
    <>
      <PageHead title="الإنتاج ونقاط العمل" sub="عرض بس. وضع كل طلبية جاي من سجل الطلبيات: لما تتعلّم «جاهزة الخشب» بتكمل بالنجارة، «جاهزة القماش» بالقصيص، «جاهزة التصنيع» بالتصنيع — ولما الثلاثة يكملوا بتصير جاهزة للنقل لحالها. أي تغيير بيكون من الطلبيات.">
        <div className="fl">
          <Link href={`/production${sp.done ? "?done=1" : ""}`} className={`pill${!sp.dept ? " on" : ""}`}>كل المحطات</Link>
          {STATIONS.map((d) => <Link key={d.key} href={`/production?dept=${d.key}${sp.done ? "&done=1" : ""}`} className={`pill${sp.dept === d.key ? " on" : ""}`}>{d.label}</Link>)}
          <Link href={`/production?${sp.dept ? `dept=${sp.dept}&` : ""}${sp.done ? "" : "done=1"}`} className={`pill${sp.done ? " on" : ""}`}>إظهار المكتملة</Link>
        </div>
      </PageHead>
      <OrderSearch q={sp.q} hidden={{ dept: sp.dept, done: sp.done }} />
      <div className="grid" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${shown.length === 1 ? 420 : 260}px, 1fr))` }}>
        {shown.map((d) => {
          const all = rows.filter(d.applies);
          const done = all.filter(d.done);
          const l = d.key === "ready" ? done : all.filter((o) => sp.done || !d.done(o));
          return (
            <div key={d.key} className="card" style={{ alignSelf: "start" }}>
              <div className="rowb"><h2>{d.label}</h2><span className="acts">{d.key === "ready" ? <Tag tone="ok">{done.length} جاهزة</Tag> : <><Tag tone="mu">{all.length - done.length} قيد العمل</Tag>{done.length ? <Tag tone="ok">{done.length} مكتملة</Tag> : null}</>}</span></div>
              <span className="sub" style={{ textAlign: "start" }}>{d.hint}</span>
              {l.length === 0 ? <Empty>لا طلبيات</Empty> : l.map((o) => (
                <div key={o.id} style={{ border: "1px solid var(--bd)", borderRadius: 12, padding: 10, display: "flex", flexDirection: "column", gap: 7, background: "#fff" }}>
                  <div className="rowb">
                    <Link href={`/orders/${o.id}`}><b className="num" style={{ fontSize: 13, color: "var(--br)" }}>{ono(o)}</b><div className="sub">{o.statement} · {o.cust_name}</div></Link>
                    {o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}
                  </div>
                  <span className={`sub num${o.late ? " late" : ""}`} style={{ textAlign: "start" }}>التسليم {dshow(o.due_date)}</span>
                  <div className="fl" style={{ gap: 4 }}>
                    <Flag on={o.wood_ready === "yes"} l="خشب" />
                    {hasFabric(o) ? <Flag on={o.fabric_ready === "yes"} l="قماش" /> : null}
                    <Flag on={o.mfg_ready === "yes"} l="تصنيع" />
                    <StageTag stage={o.stage} />
                  </div>
                  <div className="bar" title={`${o.progress}%`}><i style={{ width: `${o.progress}%` }} /></div>
                  {d.key !== "ready" && d.key !== "mfg" ? <Link href={`/production/ticket/${o.id}?dept=${d.key}`} className="btn sm">🎫 تذكرة عمل</Link> : null}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
