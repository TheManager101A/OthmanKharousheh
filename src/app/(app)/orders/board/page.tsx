import Link from "next/link";
import { Money, PageHead, Tag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { dshow } from "@/lib/format";
import { STAGES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Board() {
  await requireModule("orders");
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").or(`stage.neq.sold,sale_date.gte.${new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)}`).neq("stage", "cancelled").order("due_date", { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as OrderRow[];
  return (
    <>
      <PageHead title="لوحة المراحل" sub="المرحلة بتتحدد تلقائياً من أعمدة الإكسل: مطلوب قماش ← استلام القماش ← جاهزة الخشب/القماش ← جاهزة التصنيع ← التحميل ← البيع. (المباعة آخر 30 يوم فقط)" />
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", alignItems: "start" }}>
        {STAGES.filter((s) => s.key !== "cancelled").map((s) => {
          const list = rows.filter((r) => r.stage === s.key);
          return (
            <div key={s.key} className="card" style={{ background: "#fbf7ee", gap: 9, padding: 14 }}>
              <div className="rowb"><b>{s.label}</b><Tag tone={s.tone}>{list.length}</Tag></div>
              {list.map((o) => (
                <Link key={o.id} href={`/orders/${o.id}`} style={{ background: "#fff", border: "1px solid var(--bd)", borderRadius: 12, padding: 10, display: "flex", flexDirection: "column", gap: 4 }}>
                  <div className="rowb"><b className="num" style={{ fontSize: 13 }}>{o.code}</b>{o.urgent ? <Tag tone="er">مستعجلة</Tag> : null}</div>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{o.statement}</span>
                  <span className="sub">{o.cust_name ?? "—"}{o.workshop_name ? ` · ${o.workshop_name}` : ""}</span>
                  <div className="rowb"><span className={`sub num${o.late ? " late" : ""}`}>{o.due_date ? `التسليم ${dshow(o.due_date)}` : ""}</span><Money v={o.sale_price} className="sub" /></div>
                </Link>
              ))}
              {list.length === 0 ? <span className="sub" style={{ textAlign: "center" }}>—</span> : null}
            </div>
          );
        })}
      </div>
    </>
  );
}
