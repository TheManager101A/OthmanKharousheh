import Link from "next/link";
import { Empty, PageHead, StageTag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dtshow, ono } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** ملاحظات الدعم الفني الجديدة على الطلبيات — بتنعلّم «تمت المشاهدة» من صفحة الطلبية. */
export default async function Page() {
  await requireModule("dash");
  const sb = await db();
  const { data } = await sb.from("kh_order_notes").select("id, body, by_name, created_at, order_id, kh_orders(code, dealer_ref, statement)").is("seen_at", null).order("created_at", { ascending: false });
  const { data: st } = await sb.from("kh_orders_v").select("id, stage").in("id", [...new Set((data ?? []).map((n) => n.order_id))]);
  const stage = new Map((st ?? []).map((x) => [x.id, x.stage]));
  return (
    <>
      <PageHead title="🎧 ملاحظات الدعم الفني" sub="ملاحظات كتبها الدعم الفني على الطلبيات (غالباً بعد اتصال من الزبون). افتح الطلبية واكبس «تمت المشاهدة»." />
      <div className="card">
        {(data ?? []).length === 0 ? <Empty>ما في ملاحظات جديدة ✓</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>المرحلة</th><th>الملاحظة</th><th>كتبها</th><th></th></tr></thead>
            <tbody>{(data ?? []).map((n) => {
              const o = n.kh_orders as unknown as { code: string; statement: string | null } | null;
              return (
                <tr key={n.id}><td><b className="num">{ono(o)}</b><div className="sub">{o?.statement}</div></td><td><StageTag stage={stage.get(n.order_id) ?? "new"} /></td>
                  <td style={{ whiteSpace: "pre-wrap" }}>{n.body}</td><td className="sub">{n.by_name}<div>{dtshow(n.created_at)}</div></td>
                  <td><Link href={`/orders/${n.order_id}`} className="btn sm">فتح الطلبية</Link></td></tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
