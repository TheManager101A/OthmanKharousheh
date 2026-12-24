import { blockWh } from "@/lib/auth";
import Link from "next/link";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company, fabricLines } from "@/lib/data";
import { dshow, today } from "@/lib/format";
import { richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";

/** Printable fabric order for one supplier. */
export default async function FabricOrderSheet({ searchParams }: { searchParams: Promise<{ supplier?: string; tab?: string }> }) {
  await blockWh();
  await requireModule("orders");
  const sp = await searchParams;
  const sb = await db();
  const [lines, co, sup] = await Promise.all([
    fabricLines(), company(),
    sp.supplier ? sb.from("kh_suppliers").select("name, phone").eq("id", sp.supplier).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const rows = lines.filter((r) => !r.received && (r.supplier_id ?? "") === (sp.supplier ?? "") && (sp.tab === "ordered" ? !!r.order_date : !r.order_date));
  return (
    <>
      <div className="acts noprint" style={{ marginBottom: 12 }}><PrintButton /><Link href={`/orders/fabric?tab=${sp.tab ?? "todo"}`} className="btn">رجوع</Link></div>
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12, alignItems: "flex-start" }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b>{co.phone ? <div className="sub">{co.phone}</div> : null}</div>
          <div style={{ textAlign: "end" }}><b style={{ color: "#8A6528", fontSize: 19 }}>طلبية قماش</b><div className="sub">التاريخ: <span className="num">{today()}</span></div></div>
        </div>
        <div style={{ background: "#F6F1E9", borderRadius: 10, padding: 10, margin: "12px 0" }}>إلى المورد: <b>{sup.data?.name ?? "—"}</b>{sup.data?.phone ? <span className="num"> · {sup.data.phone}</span> : null}</div>
        <table>
          <thead><tr><th>#</th><th>نوع القماش</th><th>الكمية</th><th>للطلبية</th><th>القياسات / الملاحظات</th><th>مطلوب قبل</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.id}><td>{i + 1}</td><td><b>{r.fabric_name}</b></td><td>{r.qty ?? "—"}</td><td className="num">{r.code}</td><td style={{ whiteSpace: "pre-wrap" }}>{richText(r.cutter_details)}</td><td className="num">{dshow(r.expected_date ?? r.due_date)}</td></tr>
          ))}</tbody>
        </table>
        <div className="rowb" style={{ marginTop: 40 }}><span>توقيع الطالب: ____________</span><span>استلام المورد: ____________</span></div>
      </div>
    </>
  );
}
