import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company, vatRates, type OrderRow } from "@/lib/data";
import { fmt, splitVat, today } from "@/lib/format";
import { FLAG_COLS, PAY_METHODS, REGIONS, VAL_LABEL } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function PrintOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ doc?: string }> }) {
  await requireModule("orders");
  const { id } = await params;
  const { doc } = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  const [items, pays, co, vat] = await Promise.all([
    sb.from("kh_order_items").select("*").eq("order_id", id).order("sort"),
    sb.from("kh_payments").select("*").eq("order_id", id).order("paid_on"),
    company(), vatRates(),
  ]);
  const rate = o.region === "i" ? vat.i : vat.w;
  const { net, vat: v } = splitVat(Number(o.sale_price), rate);
  const lines = (items.data ?? []).length ? items.data! : [{ id: "x", name: o.statement ?? "طلبية", spec: o.details, qty: 1, price: o.sale_price }];
  const work = doc === "work";
  const box = { background: "#F6F1E9", borderRadius: 10, padding: 10 };

  return (
    <>
      <div className="acts noprint"><PrintButton /><Link href={`/orders/${id}/print?doc=${work ? "invoice" : "work"}`} className="btn">{work ? "🧾 الفاتورة" : "🪚 ورقة التصنيع"}</Link><Link href={`/orders/${id}`} className="btn">رجوع للطلبية</Link></div>
      <div className="sheet">
        <div className="rowb" style={{ alignItems: "flex-start", borderBottom: "3px solid #2a1f17", paddingBottom: 14 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div className="logo">خ</div>
            <div><b style={{ fontSize: 18 }}>{co.name}</b>{co.address ? <div className="sub">{co.address}{co.phone ? ` · ${co.phone}` : ""}</div> : null}{co.dealer_no ? <div className="sub">رقم المشتغل المرخّص: {co.dealer_no}</div> : null}</div>
          </div>
          <div style={{ textAlign: "end" }}>
            <b style={{ color: "#8A6528", fontSize: 19 }}>{work ? "ورقة تصنيع" : "فاتورة ضريبية"}</b>
            <div className="num"><b>{o.code}</b></div>
            <div className="sub">التاريخ: <span className="num">{work ? today() : o.sale_date ?? o.order_date}</span>{o.due_date ? <><br />التسليم: <span className="num">{o.due_date}</span></> : null}</div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "14px 0" }}>
          <div style={box}><div className="sub">{work ? "الزبون" : "فاتورة إلى"}</div><b>{o.cust_name ?? "—"}</b>{!work && o.cust_phone ? <div className="sub num" style={{ textAlign: "start" }}>{o.cust_phone}</div> : null}{o.cust_city ? <div className="sub">{o.cust_city}</div> : null}</div>
          <div style={box}><div className="sub">تفاصيل</div>{work ? <>الورشة: <b>{o.workshop_name ?? "—"}</b><br />القماش: <b>{o.fabric_name ?? "—"}</b>{o.urgent ? <><br /><b style={{ color: "#a33a3a" }}>⚠ مستعجلة</b></> : null}</> : <>{REGIONS[o.region]?.label} · ضريبة {rate}%<br />الطلبية رقم <b className="num">{o.no}</b></>}</div>
        </div>
        <table>
          <thead><tr><th>#</th><th>البيان</th><th>الكمية</th>{work ? null : <><th>سعر الوحدة</th><th>المجموع</th></>}</tr></thead>
          <tbody>{lines.map((x, k) => (
            <tr key={x.id}><td>{k + 1}</td><td><b>{x.name}</b>{x.spec ? <div className="sub" style={{ whiteSpace: "pre-wrap" }}>{x.spec}</div> : null}</td><td className="num">{Number(x.qty)}</td>
              {work ? null : <><td className="num">{fmt(x.price)} ₪</td><td className="num"><b>{fmt(Number(x.qty) * Number(x.price))} ₪</b></td></>}</tr>
          ))}</tbody>
        </table>
        {work ? (
          <>
            {o.details ? <div style={{ ...box, marginTop: 14, whiteSpace: "pre-wrap" }}><div className="sub">تفاصيل التصنيع</div>{o.details}</div> : null}
            <h3 style={{ margin: "16px 0 6px" }}>حالة الطلبية</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              {FLAG_COLS.slice(0, 7).map((c) => <div key={c.key} style={{ border: "1px solid #E4D9C7", borderRadius: 8, padding: "6px 10px" }}><span className="sub">{c.label}: </span><b>{VAL_LABEL[String(o[c.key as keyof OrderRow])]}</b></div>)}
            </div>
            <div style={{ marginTop: 14 }}><div className="sub">ملاحظات</div><div style={{ border: "1px solid #E4D9C7", borderRadius: 8, minHeight: 80, padding: 8 }}>{o.notes}</div></div>
            <div className="rowb" style={{ marginTop: 40 }}><span>توقيع الورشة: ____________</span><span>توقيع مدير المنجرة: ____________</span></div>
          </>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
              <div style={{ minWidth: "min(100%, 300px)", display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="rowb"><span>الصافي قبل الضريبة</span><span className="num">{fmt(net)} ₪</span></div>
                <div className="rowb"><span>ضريبة القيمة المضافة {rate}%</span><span className="num">{fmt(v)} ₪</span></div>
                <div className="rowb" style={{ background: "#2a1f17", color: "#fff", borderRadius: 10, padding: "9px 14px" }}><b>الإجمالي المستحق</b><b className="num" style={{ fontSize: 18 }}>{fmt(o.sale_price)} ₪</b></div>
                {(pays.data ?? []).map((p) => <div key={p.id} className="rowb sub"><span>دفعة {PAY_METHODS[p.method]} <span className="num">{p.paid_on}</span></span><span className="num">− {fmt(p.amount)} ₪</span></div>)}
                <div className="rowb"><b>الرصيد المتبقي</b><b className="num">{fmt(o.remaining)} ₪</b></div>
              </div>
            </div>
            <div className="rowb" style={{ marginTop: 40 }}><span>توقيع الزبون: ______________</span><span>ختم وتوقيع الشركة: ______________</span></div>
            <div className="rowb sub" style={{ borderTop: "1px solid #E4D9C7", marginTop: 18, paddingTop: 8 }}><span>شكراً لتعاملكم — {co.name}</span><span>صفحة 1 من 1</span></div>
          </>
        )}
      </div>
    </>
  );
}
