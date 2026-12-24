import Link from "next/link";
import { Empty, PageHead, StageTag, Tag, TicketTag } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dshow, dtshow } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** بحث شامل للدعم الفني: بالطلبيات وطلبيات الدعم والرسائل — برقم الطلبية أو رقم التلفون أو المشكلة. */
export default async function SupportSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireModule("support");
  const q = ((await searchParams).q ?? "").trim();
  const t = q.replace(/[%,()]/g, " ").trim();
  const sb = await db();
  const [orders, tickets, msgs] = t ? await Promise.all([
    sb.from("kh_orders_v").select("id, code, dealer_ref, statement, end_name, end_phone, end_phone2, stage, delivered_at, warranty_until").or(`code.ilike.%${t}%,dealer_ref.ilike.%${t}%,end_phone.ilike.%${t}%,end_phone2.ilike.%${t}%,end_name.ilike.%${t}%,statement.ilike.%${t}%`).limit(50),
    sb.from("kh_tickets").select("id, no, title, status, created_at, ext_name, ext_phone, ext_order_ref, kh_orders(code, end_name, end_phone)").or(`title.ilike.%${t}%,description.ilike.%${t}%,details.ilike.%${t}%,item.ilike.%${t}%,ext_phone.ilike.%${t}%,ext_name.ilike.%${t}%,ext_order_ref.ilike.%${t}%`).order("created_at", { ascending: false }).limit(50),
    sb.from("kh_messages").select("id, body, created_at, to_id, from_id").ilike("body", `%${t}%`).order("created_at", { ascending: false }).limit(30),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  // طلبيات دعم مرتبطة بطلبيات لقيناها برقم التلفون
  const orderIds = (orders.data ?? []).map((o) => o.id);
  const linked = orderIds.length ? (await sb.from("kh_tickets").select("id, no, title, status, created_at, ext_name, ext_phone, ext_order_ref, kh_orders(code, end_name, end_phone)").in("order_id", orderIds).limit(50)).data ?? [] : [];
  const allTickets = [...(tickets.data ?? []), ...linked.filter((x) => !(tickets.data ?? []).some((y) => y.id === x.id))];
  return (
    <>
      <PageHead title="🔎 بحث شامل" sub="دوّر برقم الطلبية أو رقم المصدر أو رقم تلفون الزبون أو كلمة من المشكلة — بيطلع من الطلبيات وطلبيات الدعم والرسائل الداخلية." />
      <form method="get" className="card filters">
        <label className="fld" style={{ flex: 1 }}>بحث<input className="inp" name="q" defaultValue={q} autoFocus placeholder="مثال: KH-270012 أو 0599123456 أو كسر بالرجل" /></label>
        <button className="btn pri">بحث</button>
      </form>
      {!t ? null : (
        <>
          <div className="card"><h2>الطلبيات ({(orders.data ?? []).length})</h2>
            {(orders.data ?? []).length === 0 ? <Empty>ما في طلبيات</Empty> : (
              <div className="tw"><table><thead><tr><th>الطلبية</th><th>البيان</th><th>الزبون</th><th>المرحلة</th><th>الكفالة</th><th></th></tr></thead>
                <tbody>{(orders.data ?? []).map((o) => (
                  <tr key={o.id}><td><b className="num">{o.code}</b>{o.dealer_ref ? <div className="sub num">رقم المصدر: {o.dealer_ref}</div> : null}</td><td>{o.statement}</td>
                    <td>{o.end_name ?? "—"}<div className="sub num">{o.end_phone ?? ""}</div></td><td><StageTag stage={o.stage} /></td>
                    <td>{o.warranty_until ? <Tag tone={o.warranty_until >= new Date().toISOString().slice(0, 10) ? "ok" : "er"}>لـ {dshow(o.warranty_until)}</Tag> : "—"}</td>
                    <td><Link href={`/support?v=new&order=${o.id}`} className="btn sm">🎧 طلبية دعم</Link></td></tr>
                ))}</tbody></table></div>
            )}
          </div>
          <div className="card"><h2>طلبيات الدعم الفني ({allTickets.length})</h2>
            {allTickets.length === 0 ? <Empty>ما في طلبيات دعم</Empty> : (
              <div className="tw"><table><thead><tr><th>#</th><th>المشكلة</th><th>الزبون</th><th>الطلبية</th><th>الحالة</th><th>التاريخ</th></tr></thead>
                <tbody>{allTickets.map((x) => {
                  const o = x.kh_orders as unknown as { code: string; end_name: string | null; end_phone: string | null } | null;
                  return (
                    <tr key={x.id} className="clk"><td><Link href={`/support/${x.id}`} className="num" style={{ fontWeight: 700, color: "var(--br)" }}>{x.no}</Link></td><td><Link href={`/support/${x.id}`}>{x.title}</Link></td>
                      <td>{x.ext_name ?? o?.end_name ?? "—"}<div className="sub num">{x.ext_phone ?? o?.end_phone ?? ""}</div></td><td className="num">{o?.code ?? x.ext_order_ref ?? "—"}</td><td><TicketTag s={x.status} /></td><td className="sub">{dtshow(x.created_at)}</td></tr>
                  );
                })}</tbody></table></div>
            )}
          </div>
          <div className="card"><h2>الرسائل الداخلية ({(msgs.data ?? []).length})</h2>
            {(msgs.data ?? []).length === 0 ? <Empty>ما في رسائل</Empty> : (msgs.data ?? []).map((m) => (
              <Link key={m.id} href="/messages" className="msg-hit"><span className="sub">{dtshow(m.created_at)}{m.to_id ? "" : " · للكل"}</span><span>{m.body}</span></Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
