import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company, supplierFabricLines } from "@/lib/data";
import { dshow, fmt, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

/** كشف حساب مورد القماش: كل طلبية قماش طلبناها من عنده بتاريخها وكميتها وسعرها، ومجموعها — للطباعة والجرد. */
export default async function SupplierStatement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireModule("fin");
  const { id } = await params;
  const sp = await searchParams;
  const okD = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const from = okD(sp.from), to = okD(sp.to) ?? today();
  const sb = await db();
  const { data: s } = await sb.from("kh_suppliers").select("id, name, phone, address").eq("id", id).maybeSingle();
  if (!s) notFound();
  const [all, co] = await Promise.all([supplierFabricLines(id, from, to), company()]);
  const lines = all.filter((l) => !l.cancelled);
  let run = 0;
  const rows = lines.map((l) => { run += l.cost; return { ...l, run }; });
  const total = run;
  const orders = new Set(lines.map((l) => l.order_id)).size;
  const noPrice = lines.filter((l) => !l.cost).length;

  return (
    <>
      <div className="acts noprint" style={{ marginBottom: 12 }}>
        <form method="get" className="fl">
          <label className="fl">من<input className="inp" type="date" name="from" defaultValue={from ?? ""} style={{ height: 32 }} /></label>
          <label className="fl">لـ<input className="inp" type="date" name="to" defaultValue={to} style={{ height: 32 }} /></label>
          <button className="btn sm">عرض</button>
        </form>
        <PrintButton /><Link href={`/finance/suppliers/${id}`} className="btn">رجوع للمورد</Link>
      </div>
      {noPrice ? <div className="msg-er noprint">⚠ في {noPrice} طلبية قماش بدون سعر بهالفترة — عبّي أسعارها من صفحة المورد قبل الطباعة.</div> : null}
      <div className="sheet">
        <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 12, alignItems: "flex-start" }}>
          <div><b style={{ fontSize: 18 }}>{co.name}</b>{co.phone ? <div className="sub">{co.phone}</div> : null}</div>
          <div style={{ textAlign: "end" }}>
            <b style={{ color: "#8A6528", fontSize: 19 }}>كشف حساب مورد — طلبيات القماش</b>
            <div className="num"><b>{from ? `${dshow(from)} – ` : "حتى "}{dshow(to)}</b></div>
            <div className="sub">طُبع: <span className="num">{today()}</span></div>
          </div>
        </div>
        <div style={{ background: "#F6F1E9", borderRadius: 10, padding: 10, margin: "12px 0" }}>
          المورد: <b>{s.name}</b>{s.phone ? <span className="num"> · {s.phone}</span> : null}{s.address ? ` · ${s.address}` : ""}
          <span style={{ float: "inline-end" }}>عدد الطلبيات: <b className="num">{orders}</b> · سطور القماش: <b className="num">{lines.length}</b></span>
        </div>
        <table>
          <thead><tr><th>#</th><th>التاريخ</th><th>الطلبية</th><th>الوسيط / البيان</th><th>القماش</th><th>الكمية</th><th>السعر</th><th>المجموع التراكمي</th></tr></thead>
          <tbody>
            {rows.map((l, i) => (
              <tr key={l.id}>
                <td className="num">{i + 1}</td><td className="num">{dshow(l.date)}</td><td className="num">{l.code}</td>
                <td>{l.cust_name ?? "—"}{l.statement ? <div className="sub">{l.statement}</div> : null}</td>
                <td>{l.fabric_name}</td><td>{l.qty ?? "—"}</td>
                <td className="num">{l.cost ? `${fmt(l.cost)} ₪` : "—"}</td><td className="num"><b>{fmt(l.run)} ₪</b></td>
              </tr>
            ))}
            {!rows.length ? <tr><td colSpan={8} style={{ textAlign: "center", color: "#6b5a48" }}>لا طلبيات قماش من هذا المورد في هذه الفترة</td></tr> : null}
          </tbody>
          <tfoot><tr style={{ fontWeight: 700, background: "#f7f1e6" }}><td colSpan={6}>المجموع</td><td className="num" colSpan={2}>{fmt(total)} ₪</td></tr></tfoot>
        </table>
        <div className="rowb" style={{ marginTop: 14, background: "#2a1f17", color: "#fff", borderRadius: 10, padding: "10px 14px" }}>
          <b>مجموع طلبيات القماش من {s.name}</b><b className="num" style={{ fontSize: 18 }}>{fmt(total)} ₪</b>
        </div>
        <div className="rowb" style={{ marginTop: 40 }}><span>توقيع المورد: ____________</span><span>توقيع المحاسب: ____________</span></div>
      </div>
    </>
  );
}
