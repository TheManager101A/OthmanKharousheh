import { Empty, PageHead, StageTag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dtshow, ono } from "@/lib/format";
import { roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

/** الملاحظات اللي انبعتت على الطلبيات (من المخازن والدعم) — بتوصل للدعم الفني والمدير. */
export default async function SupportNotes() {
  await requireModule("support");
  const sb = await db();
  const { data } = await sb.from("kh_order_notes").select("id, body, by_name, by_role, created_at, seen_at, seen_by, order_id").order("created_at", { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((n) => n.order_id))];
  const { data: os } = ids.length ? await sb.from("kh_orders_v").select("id, code, dealer_ref, statement, end_name, end_phone, stage").in("id", ids) : { data: [] };
  const om = new Map((os ?? []).map((o) => [o.id, o]));
  return (
    <>
      <PageHead title="📝 ملاحظات الطلبيات" sub="كل ملاحظة انبعتت على طلبية — من أمناء المخازن أو الدعم الفني. المدير بيعلّمها «تمت المشاهدة» من صفحة الطلبية." />
      <div className="card">
        {(data ?? []).length === 0 ? <Empty>ما في ملاحظات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الطلبية</th><th>الزبون</th><th>المرحلة</th><th>الملاحظة</th><th>من</th><th>المدير</th></tr></thead>
            <tbody>{(data ?? []).map((n) => {
              const o = om.get(n.order_id);
              return (
                <tr key={n.id}><td><b className="num">{ono(o)}</b><div className="sub">{o?.statement}</div></td><td>{o?.end_name ?? "—"}<div className="sub num">{o?.end_phone ?? ""}</div></td>
                  <td>{o ? <StageTag stage={o.stage} /> : null}</td><td style={{ whiteSpace: "pre-wrap" }}>{n.body}</td>
                  <td className="sub">{n.by_name}{n.by_role ? ` — ${roleLabel(n.by_role)}` : ""}<div>{dtshow(n.created_at)}</div></td>
                  <td>{n.seen_at ? <span className="sub">✓ {n.seen_by}</span> : <span className="tag t-wn">لسا</span>}</td></tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
