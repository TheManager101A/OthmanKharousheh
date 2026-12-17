import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company, vatRates, type OrderRow } from "@/lib/data";
import { fmt, splitVat, today } from "@/lib/format";
import { FLAG_COLS, VAL_LABEL } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

type SP = { doc?: string; lang?: string; stamp?: string; qr?: string; copies?: string };

export default async function PrintOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireModule("orders");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  const [items, pays, co, vat] = await Promise.all([
    sb.from("kh_order_items").select("*").eq("order_id", id).order("sort"),
    sb.from("kh_payments").select("*").eq("order_id", id).order("paid_on"),
    company(), vatRates(),
  ]);
  const work = sp.doc === "work";
  const lang = sp.lang === "en" || sp.lang === "he" ? sp.lang : "ar";
  const stamp = sp.stamp !== "0", qr = sp.qr !== "0", copies = sp.copies === "2" ? 2 : 1;
  const L = (a: string, e: string, h: string) => (lang === "en" ? e : lang === "he" ? h : a);
  const PM: Record<string, [string, string, string]> = { cash: ["نقد", "Cash", "מזומן"], cheque: ["شيك", "Cheque", "שיק"], transfer: ["تحويل", "Transfer", "העברה"], card: ["بطاقة", "Card", "כרטיס"] };
  const rate = o.region === "i" ? vat.i : vat.w;
  const { net, vat: v } = splitVat(Number(o.sale_price), rate);
  const sub = (items.data ?? []).reduce((a, x) => a + Number(x.qty) * Number(x.price), 0);
  const lines = (items.data ?? []).length ? items.data! : [{ id: "x", name: o.statement ?? "طلبية", spec: o.details, qty: 1, price: o.sale_price }];
  const box = { background: "#F6F1E9", borderRadius: 10, padding: 10 };
  const q = (k: keyof SP, val: string) => { const p = new URLSearchParams({ doc: sp.doc ?? "invoice", lang, stamp: stamp ? "1" : "0", qr: qr ? "1" : "0", copies: String(copies) }); p.set(k, val); return `/orders/${id}/print?${p}`; };

  const Sheet = ({ copy }: { copy?: string }) => (
    <div className="sheet" dir={lang === "en" ? "ltr" : "rtl"} style={{ breakAfter: "page", marginBottom: 16 }}>
      <div className="rowb" style={{ alignItems: "flex-start", borderBottom: "3px solid #2a1f17", paddingBottom: 14 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div className="logo">خ</div>
          <div><b style={{ fontSize: 18 }}>{L(co.name, "Othman Kharousheh Furniture", "רהיטי עות'מאן ח'רושה")}</b>{co.address ? <div className="sub">{co.address}{co.phone ? ` · ${co.phone}` : ""}</div> : null}{co.dealer_no ? <div className="sub">{L("رقم المشتغل المرخّص", "Licensed dealer no.", "עוסק מורשה")}: {co.dealer_no}</div> : null}</div>
        </div>
        <div style={{ textAlign: "end" }}>
          <b style={{ color: "#8A6528", fontSize: 19 }}>{work ? "ورقة تصنيع" : L("فاتورة ضريبية", "Tax invoice", "חשבונית מס")}</b>{copy ? <div className="sub">{copy}</div> : null}
          <div className="num"><b>{o.code}</b></div>
          <div className="sub">{L("التاريخ", "Date", "תאריך")}: <span className="num">{work ? today() : o.sale_date ?? o.order_date}</span>{o.due_date ? <><br />{L("التسليم", "Delivery", "אספקה")}: <span className="num">{o.due_date}</span></> : null}</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "14px 0" }}>
        <div style={box}><div className="sub">{work ? "الزبون" : L("فاتورة إلى", "Bill to", "חשבונית ל")}</div><b>{o.cust_name ?? "—"}</b>{!work && o.cust_phone ? <div className="sub num" style={{ textAlign: "start" }}>{o.cust_phone}</div> : null}{o.cust_city ? <div className="sub">{o.cust_city}</div> : null}</div>
        <div style={box}><div className="sub">{L("تفاصيل", "Details", "פרטים")}</div>{work ? <>الورشة: <b>{o.workshop_name ?? (o.for_mahdi === "yes" ? "مهدي" : o.for_abu_nasser === "yes" ? "أبو ناصر" : "—")}</b><br />القماش: <b>{o.fabric_name ?? "—"}</b>{o.urgent ? <><br /><b style={{ color: "#a33a3a" }}>⚠ مستعجلة</b></> : null}</> : <>{L("الطلبية", "Order", "הזמנה")}: <b className="num">{o.no}</b><br />{o.region === "i" ? L("الداخل", "Inside (48)", "פנים") : L("الضفة الغربية", "West Bank", "הגדה המערבית")} · {L("ضريبة", "VAT", 'מע"מ')} {rate}%</>}</div>
      </div>
      <table>
        <thead><tr><th>#</th><th>{L("البيان", "Description", "תיאור")}</th><th>{L("الكمية", "Qty", "כמות")}</th>{work ? null : <><th>{L("سعر الوحدة", "Unit price", "מחיר")}</th><th>{L("المجموع", "Total", 'סה"כ')}</th></>}</tr></thead>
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
            {FLAG_COLS.slice(0, 9).map((c) => <div key={c.key} style={{ border: "1px solid #E4D9C7", borderRadius: 8, padding: "6px 10px" }}><span className="sub">{c.label}: </span><b>{VAL_LABEL[String(o[c.key as keyof OrderRow])]}</b></div>)}
          </div>
          <div style={{ marginTop: 14 }}><div className="sub">ملاحظات</div><div style={{ border: "1px solid #E4D9C7", borderRadius: 8, minHeight: 80, padding: 8 }}>{o.notes}</div></div>
          <div className="rowb" style={{ marginTop: 40 }}><span>توقيع الورشة: ____________</span><span>توقيع مدير المنجرة: ____________</span></div>
        </>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
            <div style={{ minWidth: "min(100%, 300px)", display: "flex", flexDirection: "column", gap: 6 }}>
              {Number(o.discount_pct) > 0 && sub > 0 ? <><div className="rowb"><span>{L("المجموع", "Subtotal", "סכום")}</span><span className="num">{fmt(sub)} ₪</span></div><div className="rowb" style={{ color: "#a33a3a" }}><span>{L("خصم", "Discount", "הנחה")} {Number(o.discount_pct)}%</span><span className="num">− {fmt(sub - Number(o.sale_price))} ₪</span></div></> : null}
              <div className="rowb"><span>{L("الصافي قبل الضريبة", "Net before VAT", "נטו")}</span><span className="num">{fmt(net)} ₪</span></div>
              <div className="rowb"><span>{L("ضريبة القيمة المضافة", "VAT", 'מע"מ')} {rate}%</span><span className="num">{fmt(v)} ₪</span></div>
              <div className="rowb" style={{ background: "#2a1f17", color: "#fff", borderRadius: 10, padding: "9px 14px" }}><b>{L("الإجمالي المستحق", "Total due", 'סה"כ לתשלום')}</b><b className="num" style={{ fontSize: 18 }}>{fmt(o.sale_price)} ₪</b></div>
              {(pays.data ?? []).map((p) => <div key={p.id} className="rowb sub" style={{ color: "#2f7d5b" }}><span>{L("دفعة", "Payment", "תשלום")} {(PM[p.method] ?? [p.method, p.method, p.method])[lang === "en" ? 1 : lang === "he" ? 2 : 0]} <span className="num">{p.paid_on}</span></span><span className="num">− {fmt(p.amount)} ₪</span></div>)}
              <div className="rowb"><b>{L("الرصيد المتبقي", "Balance", "יתרה")}</b><b className="num">{fmt(o.remaining)} ₪</b></div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 40, gap: 16, flexWrap: "wrap" }}>
            {qr ? <div style={{ width: 84, height: 84, border: "1.5px solid #2a1f17", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 12, textAlign: "center" }}>QR<br />{o.code}</div> : <span />}
            <div style={{ display: "flex", flexDirection: "column", gap: 22, fontSize: 13 }}>
              <span>{L("توقيع الزبون", "Customer signature", "חתימת לקוח")}: ______________</span>
              {stamp ? <span>{L("ختم وتوقيع الشركة", "Company stamp & signature", "חותמת וחתימה")}: ______________</span> : null}
            </div>
          </div>
          <div className="rowb sub" style={{ borderTop: "1px solid #E4D9C7", marginTop: 18, paddingTop: 8 }}><span>{L("شكراً لتعاملكم", "Thank you", "תודה")} — {L(co.name, "Othman Kharousheh Furniture", "רהיטי עות'מאן ח'רושה")}</span><span>{L("صفحة 1 من 1", "Page 1 of 1", "עמוד 1 מתוך 1")}</span></div>
        </>
      )}
    </div>
  );

  return (
    <div className="grid" style={{ gridTemplateColumns: work ? "minmax(0,1fr)" : "minmax(0,250px) minmax(0,1fr)", alignItems: "start" }}>
      {work ? null : (
        <div className="card noprint">
          <h2>إعدادات الطباعة</h2>
          <div className="fld">اللغة<div className="fl">{([["ar", "العربية"], ["en", "English"], ["he", "עברית"]] as const).map(([k, l]) => <Link key={k} href={q("lang", k)} className={`pill${lang === k ? " on" : ""}`}>{l}</Link>)}</div></div>
          <Link href={q("stamp", stamp ? "0" : "1")} className="chk">{stamp ? "☑" : "☐"} الختم والتوقيع</Link>
          <Link href={q("qr", qr ? "0" : "1")} className="chk">{qr ? "☑" : "☐"} رمز QR</Link>
          <div className="fld">عدد النسخ<div className="fl"><Link href={q("copies", "1")} className={`pill${copies === 1 ? " on" : ""}`}>1</Link><Link href={q("copies", "2")} className={`pill${copies === 2 ? " on" : ""}`}>2 — الأصل ونسخة</Link></div></div>
          <PrintButton label="🖨 طباعة / حفظ PDF" />
          <Link href={`/orders/${id}/print?doc=work`} className="btn">🪚 ورقة التصنيع</Link>
          <Link href={`/orders/${id}`} className="btn">رجوع للطلبية</Link>
          <div style={{ background: "var(--side)", borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 1.9 }}>✓ ترويسة ثابتة وجدول لا يتجاوز الصفحة<br />✓ بدون القائمة والأزرار عند الطباعة<br />✓ A4 بهوامش 12 مم</div>
        </div>
      )}
      <div style={{ minWidth: 0 }}>
        {work ? <div className="acts noprint" style={{ marginBottom: 12 }}><PrintButton /><Link href={`/orders/${id}/print`} className="btn">🧾 الفاتورة</Link><Link href={`/orders/${id}`} className="btn">رجوع للطلبية</Link></div> : null}
        <Sheet copy={copies === 2 ? L("الأصل", "Original", "מקור") : undefined} />
        {copies === 2 ? <Sheet copy={L("نسخة", "Copy", "העתק")} /> : null}
      </div>
    </div>
  );
}
