import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import type { OrderRow } from "@/lib/data";
import { today } from "@/lib/format";
import { DEPT_STEPS, DEPTS, PRIORITY, typeLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

/** Printable work ticket per department (one A4 page each), as in the design file. */
export default async function WorkTickets({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dept?: string }> }) {
  await requireModule("prod");
  const { id } = await params;
  const { dept } = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  const { data: items } = await sb.from("kh_order_items").select("*").eq("order_id", id).order("sort");
  const depts = DEPTS.filter((d) => d.key in (o.depts ?? {}) && (!dept || d.key === dept));
  const lines = (items ?? []).length ? items! : [{ id: "x", name: o.statement ?? "", spec: o.details, qty: 1 }];
  const box = { background: "#F6F1E9", borderRadius: 10, padding: 10 };
  return (
    <>
      <div className="acts noprint"><PrintButton label={`🖨 طباعة ${depts.length > 1 ? "كل التذاكر" : "التذكرة"}`} /><Link href={`/orders/${id}`} className="btn">رجوع للطلبية</Link></div>
      {depts.length === 0 ? <div className="empty">الطلبية غير موزّعة على أقسام</div> : depts.map((d) => (
        <div key={d.key} className="sheet" style={{ breakAfter: "page", marginBottom: 16 }}>
          <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12, alignItems: "flex-start" }}>
            <div><b style={{ fontSize: 13, color: "#8A6528" }}>تذكرة عمل</b><div style={{ fontSize: 26, fontWeight: 700 }}>{d.label}</div></div>
            <div style={{ textAlign: "end" }}><b className="num" style={{ fontSize: 20 }}>{o.code}</b><div className="sub">طُبعت: <span className="num">{today()}</span></div></div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, margin: "14px 0" }}>
            <div style={box}><div className="sub">الزبون</div><b>{o.cust_name ?? "—"}</b></div>
            <div style={box}><div className="sub">تاريخ التسليم</div><b className="num">{o.due_date ?? "—"}</b></div>
            <div style={box}><div className="sub">الأولوية</div><b>{PRIORITY[o.priority]?.label}{o.urgent ? " · مستعجلة" : ""}</b></div>
            <div style={box}><div className="sub">النوع</div><b>{typeLabel(o.type)}</b></div>
          </div>
          <h3 style={{ margin: "10px 0 6px" }}>المطلوب تنفيذه</h3>
          <table><thead><tr><th>#</th><th>البند والمواصفات</th><th>الكمية</th></tr></thead><tbody>
            {lines.map((i, n) => <tr key={i.id}><td>{n + 1}</td><td><b>{i.name}</b>{i.spec ? <div className="sub" style={{ whiteSpace: "pre-wrap" }}>{i.spec}</div> : null}</td><td className="num">{Number(i.qty)}</td></tr>)}
          </tbody></table>
          {o.fabric_name && (d.key === "uph" || d.key === "sew") ? <div style={{ ...box, marginTop: 10 }}>القماش: <b>{o.fabric_name}</b></div> : null}
          <h3 style={{ margin: "16px 0 6px" }}>مراحل القسم</h3>
          {(DEPT_STEPS[d.key] ?? []).map((s) => (
            <div key={s} style={{ display: "flex", gap: 10, alignItems: "center", padding: "7px 0", borderBottom: "1px solid #E8DFCF" }}>
              <span style={{ width: 18, height: 18, border: "1.5px solid #2a1f17", borderRadius: 4, flex: "none" }} /><span style={{ flex: 1 }}>{s}</span><span className="sub">الوقت: ________</span>
            </div>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
            <div><div className="sub">التقدم الحالي</div><b>{Number(o.depts[d.key])}%</b></div>
            <div><div className="sub">وزن القسم من الطلبية</div><b>{d.weight}%</b></div>
          </div>
          <div style={{ marginTop: 14 }}><div className="sub">ملاحظات</div><div style={{ border: "1px solid #E4D9C7", borderRadius: 8, minHeight: 70, padding: 8 }}>{o.notes}</div></div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 36, gap: 14, flexWrap: "wrap" }}>
            <div style={{ width: 76, height: 76, border: "1.5px solid #2a1f17", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, textAlign: "center" }}>{o.code}<br />{d.key}</div>
            <div style={{ display: "flex", gap: 30, flexWrap: "wrap" }}><span>توقيع العامل: ____________</span><span>توقيع المشرف: ____________</span></div>
          </div>
        </div>
      ))}
    </>
  );
}
