import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { monthRange } from "@/lib/finance";
import { dshow, fmt, today } from "@/lib/format";
import { PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

type Line = { d: string; t: string; ref: string; order: number; transport: number; credit: number };

/** Monthly customer statement (مقاصة): shipments (invoices) with order price and transport price, payments, opening and closing balance. */
export default async function Statement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  await requireModule("customers");
  const { id } = await params;
  const r = monthRange((await searchParams).m);
  const sb = await db();
  const { data: c } = await sb.from("kh_customers").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: orders }, { data: pays }, co] = await Promise.all([
    sb.from("kh_orders").select("id, code, statement, order_date, sale_price, cancelled").eq("customer_id", id).eq("cancelled", false),
    sb.from("kh_payments").select("*").eq("customer_id", id),
    company(),
  ]);
  const ids = (orders ?? []).map((o) => o.id);
  const { data: ships } = ids.length ? await sb.from("kh_shipment_orders").select("order_id, transport_price, kh_shipments(no, kind, depart_at, created_at)").in("order_id", ids) : { data: [] };
  const lines: Line[] = [];
  (orders ?? []).forEach((o) => lines.push({ d: o.order_date, t: `طلبية — ${o.statement ?? ""}`, ref: o.code ?? "", order: Number(o.sale_price), transport: 0, credit: 0 }));
  (ships ?? []).forEach((s) => {
    const sh = s.kh_shipments as unknown as { no: number; kind: string; depart_at: string | null; created_at: string } | null;
    const o = (orders ?? []).find((x) => x.id === s.order_id);
    if (!sh || !Number(s.transport_price)) return;
    lines.push({ d: (sh.depart_at ?? sh.created_at).slice(0, 10), t: `إرسالية #${sh.no} — نقل ${sh.kind === "transfer" ? "لمخزن الداخل" : "للزبون"}`, ref: o?.code ?? "", order: 0, transport: Number(s.transport_price), credit: 0 });
  });
  (pays ?? []).filter((p) => p.cheque_status !== "bounced").forEach((p) => lines.push({ d: p.paid_on, t: `دفعة ${PAY_METHODS[p.method]}${p.cheque_no ? ` #${p.cheque_no}` : ""}${p.cheque_status === "pending" || p.cheque_status === "deposited" ? " (شيك لم يُصرف)" : ""}`, ref: (orders ?? []).find((x) => x.id === p.order_id)?.code ?? "", order: 0, transport: 0, credit: Number(p.amount) }));
  lines.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : b.order + b.transport - (a.order + a.transport)));
  const before = lines.filter((l) => l.d < r.from), inMonth = lines.filter((l) => l.d >= r.from && l.d <= r.to);
  const opening = before.reduce((a, l) => a + l.order + l.transport - l.credit, 0);
  let bal = opening;
  const rows = inMonth.map((l) => { bal += l.order + l.transport - l.credit; return { ...l, bal }; });
  const sum = (k: "order" | "transport" | "credit") => inMonth.reduce((a, l) => a + l[k], 0);
  const prev = monthRange(new Date(Date.UTC(Number(r.month.slice(0, 4)), Number(r.month.slice(5)) - 2, 1)).toISOString().slice(0, 7)).month;
  const next = monthRange(new Date(Date.UTC(Number(r.month.slice(0, 4)), Number(r.month.slice(5)), 1)).toISOString().slice(0, 7)).month;

  return (
    <>
      <div className="acts noprint" style={{ marginBottom: 12 }}>
        <Link className="btn sm" href={`/customers/${id}/statement?m=${prev}`}>→ الشهر السابق</Link>
        <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} /><button className="btn sm">عرض</button></form>
        <Link className="btn sm" href={`/customers/${id}/statement?m=${next}`}>الشهر التالي ←</Link>
        <PrintButton /><Link href={`/customers/${id}`} className="btn">رجوع للزبون</Link>
      </div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12, alignItems: "flex-start" }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b>{co.phone ? <div className="sub">{co.phone}</div> : null}</div>
          <div style={{ textAlign: "end" }}><b style={{ color: "#8A6528", fontSize: 19 }}>كشف حساب — مقاصة</b><div className="num"><b>{r.month}</b></div><div className="sub">طُبع: <span className="num">{today()}</span></div></div>
        </div>
        <div style={{ background: "#F6F1E9", borderRadius: 10, padding: 10, margin: "12px 0" }}>الزبون: <b>{c.name}</b>{c.phone ? <span className="num"> · {c.phone}</span> : null}{c.city ? ` · ${c.city}` : ""}</div>
        <table>
          <thead><tr><th>التاريخ</th><th>البيان</th><th>الطلبية</th><th>سعر الطلبية</th><th>سعر النقل</th><th>دفعات</th><th>الرصيد</th></tr></thead>
          <tbody>
            <tr style={{ background: "#faf5ea" }}><td colSpan={6}><b>رصيد سابق (قبل {dshow(r.from)})</b></td><td className="num"><b>{fmt(opening)} ₪</b></td></tr>
            {rows.map((l, i) => (
              <tr key={i}><td className="num">{dshow(l.d)}</td><td>{l.t}</td><td className="num">{l.ref}</td>
                <td className="num">{l.order ? `${fmt(l.order)} ₪` : "—"}</td><td className="num">{l.transport ? `${fmt(l.transport)} ₪` : "—"}</td><td className="num">{l.credit ? `${fmt(l.credit)} ₪` : "—"}</td><td className="num"><b>{fmt(l.bal)} ₪</b></td></tr>
            ))}
            {!rows.length ? <tr><td colSpan={7} style={{ textAlign: "center", color: "#6b5a48" }}>لا حركات في هذا الشهر</td></tr> : null}
          </tbody>
          <tfoot><tr style={{ fontWeight: 700, background: "#f7f1e6" }}><td colSpan={3}>مجموع الشهر</td><td className="num">{fmt(sum("order"))} ₪</td><td className="num">{fmt(sum("transport"))} ₪</td><td className="num">{fmt(sum("credit"))} ₪</td><td className="num">{fmt(bal)} ₪</td></tr></tfoot>
        </table>
        <div className="rowb" style={{ marginTop: 14, background: "#2a1f17", color: "#fff", borderRadius: 10, padding: "10px 14px" }}><b>الرصيد المستحق نهاية {r.month}</b><b className="num" style={{ fontSize: 18 }}>{fmt(bal)} ₪</b></div>
        <div className="rowb" style={{ marginTop: 40 }}><span>توقيع الزبون: ____________</span><span>توقيع المحاسب: ____________</span></div>
      </div>
    </>
  );
}
