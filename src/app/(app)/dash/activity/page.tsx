import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dtshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export default async function Activity() {
  await requireModule("dash");
  const sb = await db();
  const { data } = await sb.from("kh_order_log").select("id, text, staff_name, created_at, order_id, kh_orders(code, statement)").order("created_at", { ascending: false }).limit(80);
  return (
    <>
      <PageHead title="آخر النشاطات" sub="كل تغيير على الطلبيات بيتسجّل تلقائياً: مين غيّر شو وإمتى." />
      <div className="card">
        {(data ?? []).length === 0 ? <Empty>لا نشاط بعد</Empty> : (
          <div className="timeline">{(data ?? []).map((l) => {
            const o = l.kh_orders as unknown as { code: string; statement: string | null } | null;
            return <div key={l.id}><Link href={`/orders/${l.order_id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{o?.code}</Link> <span className="sub">{o?.statement}</span> · <b>{l.staff_name}</b> <span className="sub num">{dtshow(l.created_at)}</span><div>{l.text}</div></div>;
          })}</div>
        )}
      </div>
    </>
  );
}
