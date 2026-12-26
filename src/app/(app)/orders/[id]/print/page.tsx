import { blockWh } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/forms";
import { requireModule } from "@/lib/auth";
import { company, type OrderRow } from "@/lib/data";
import { fmt } from "@/lib/format";
import { VAL_LABEL } from "@/lib/meta";
import { cleanRich } from "@/lib/rich";
import { db } from "@/lib/supabase/server";

type SP = { lang?: string; stamp?: string; qr?: string; copies?: string; costs?: string };

/** Invoice with every input of the order: customer, order data, carpenter & cutter details, fabric, delivery, price and payments. */
export default async function PrintOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await blockWh();
  const me = await requireModule("orders");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const { data } = await sb.from("kh_orders_v").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderRow;
  const [items, pays, co] = await Promise.all([
    sb.from("kh_order_items").select("*").eq("order_id", id).order("sort"),

    sb.from("kh_payments").select("*").eq("order_id", id).order("paid_on"),
    company(),
  ]);
  const lang = sp.lang === "en" || sp.lang === "he" ? sp.lang : "ar";
  const stamp = sp.stamp !== "0", qr = sp.qr !== "0", copies = sp.copies === "2" ? 2 : 1, costs = sp.costs === "1";
  const L = (a: string, e: string, h: string) => (lang === "en" ? e : lang === "he" ? h : a);
  const PM: Record<string, [string, string, string]> = { cash: ["نقد", "Cash", "מזומן"], cheque: ["شيك", "Cheque", "שיק"], transfer: ["تحويل", "Transfer", "העברה"], card: ["بطاقة", "Card", "כרטיס"] };
  const box: React.CSSProperties = { background: "#F6F1E9", borderRadius: 10, padding: 10 };
  const dd = (d: string | null) => d ?? "—";
  const q = (k: keyof SP, val: string) => {
    const p = new URLSearchParams({ lang, stamp: stamp ? "1" : "0", qr: qr ? "1" : "0", copies: String(copies), costs: costs ? "1" : "0" });
    p.set(k, val);
    return `/orders/${id}/print?${p}`;
  };
  const Row = ({ l, v: val }: { l: string; v: React.ReactNode }) => <div style={{ display: "flex", gap: 6 }}><span className="sub" style={{ minWidth: 110 }}>{l}</span><b style={{ fontWeight: 600 }}>{val ?? "—"}</b></div>;

  const Sheet = ({ copy }: { copy?: string }) => (
    <div className="sheet" dir={lang === "en" ? "ltr" : "rtl"} style={{ breakAfter: "page", marginBottom: 16 }}>
      <div className="rowb" style={{ alignItems: "flex-start", borderBottom: "3px solid #2a1f17", paddingBottom: 12 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div className="logo">خ</div>
          <div><b style={{ fontSize: 18 }}>{L(co.name, "Othman Kharousheh Furniture", "רהיטי עות'מאן ח'רושה")}</b>{co.address ? <div className="sub">{co.address}{co.phone ? ` · ${co.phone}` : ""}</div> : null}{co.dealer_no ? <div className="sub">{L("رقم المشتغل المرخّص", "Licensed dealer no.", "עוסק מורשה")}: {co.dealer_no}</div> : null}</div>
        </div>
        <div style={{ textAlign: "end" }}>
          <b style={{ color: "#8A6528", fontSize: 19 }}>{L("فاتورة", "Invoice", "חשבונית")}</b>{copy ? <div className="sub">{copy}</div> : null}
          <div className="num"><b>{o.code}</b> · #{o.no}</div>
          <div className="sub">{L("تاريخ الطلبية", "Order date", "תאריך הזמנה")}: <span className="num">{o.order_date}</span></div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "12px 0" }}>
        <div style={box}>
          <b style={{ display: "block", marginBottom: 6 }}>{L("الوسيط والزبون", "Dealer & customer", "סוחר ולקוח")}</b>
          <Row l={L("الوسيط", "Dealer", "סוחר")} v={o.cust_name} />
          {o.dealer_ref ? <Row l={L("رقم الطلبية حسب المصدر", "Source order no.", "מס׳ הזמנה במקור")} v={<span className="num">{o.dealer_ref}</span>} /> : null}
          <Row l={L("الزبون", "Customer", "לקוח")} v={o.end_name} />
          <Row l={L("الهاتف", "Phone", "טלפון")} v={<span className="num">{o.end_phone ?? "—"}</span>} />
          <Row l={L("العنوان", "Address", "כתובת")} v={[o.end_city, o.end_address].filter(Boolean).join(" · ") || "—"} />
        </div>
        <div style={box}>
          <b style={{ display: "block", marginBottom: 6 }}>{L("بيانات الطلبية", "Order details", "פרטי הזמנה")}</b>
          <Row l={L("البيان الرئيسي", "Main item", "פריט ראשי")} v={o.statement} />
          <Row l={L("موعد التسليم", "Delivery date", "מועד אספקה")} v={<span className="num">{dd(o.due_date)}</span>} />
          <Row l={L("مستعجلة", "Urgent", "דחוף")} v={o.urgent ? L("نعم", "Yes", "כן") : L("لا", "No", "לא")} />
          <Row l={L("جاهزة التصنيع", "Manufactured", "מוכן")} v={VAL_LABEL[o.mfg_ready]} />
          <Row l={L("التحميل / البيع", "Loaded / sold", "הועמס / נמכר")} v={`${VAL_LABEL[o.loaded]} / ${VAL_LABEL[o.sold]}`} />
        </div>
      </div>

      {o.details ? <div style={{ border: "1px solid #E4D9C7", borderRadius: 10, padding: 10, marginBottom: 12 }}><b>{L("تفاصيل الطلبية", "Order details", "פרטי הזמנה")}</b><div className="rich" style={{ marginTop: 6, fontSize: 13 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.details) }} /></div> : null}
      {o.carpenter_details || o.cutter_details || o.carpenter_drawing || o.cutter_drawing ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
          <div style={{ border: "1px solid #E4D9C7", borderRadius: 10, padding: 10 }}><b>{L("أعمال النجارة", "Carpentry", "נגרות")}</b><div className="rich" style={{ marginTop: 6, fontSize: 13 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.carpenter_details) || "—" }} />{o.carpenter_drawing ? <img src={o.carpenter_drawing} alt="" className="drawing" style={{ marginTop: 6 }} /> : null}</div>
          <div style={{ border: "1px solid #E4D9C7", borderRadius: 10, padding: 10 }}><b>{L("أعمال القص والتنجيد", "Cutting & upholstery", "גזירה וריפוד")}</b><div className="rich" style={{ marginTop: 6, fontSize: 13 }} dangerouslySetInnerHTML={{ __html: cleanRich(o.cutter_details) || "—" }} />{o.cutter_drawing ? <img src={o.cutter_drawing} alt="" className="drawing" style={{ marginTop: 6 }} /> : null}</div>
        </div>
      ) : null}

      <div style={{ ...box, marginBottom: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
        <b style={{ gridColumn: "1 / -1" }}>{L("القماش", "Fabric", "בד")}</b>
        <Row l={L("نوع القماش", "Fabric type", "סוג בד")} v={o.fabric_name} />
        <Row l={L("متوفر", "Available", "זמין")} v={o.fabric_available === "yes" ? L("نعم", "Yes", "כן") : o.fabric_available === "no" ? L("لا — موعد الوصول ", "No — expected ", "לא — צפוי ") + dd(o.fabric_expected_date) : "—"} />
      </div>

      {(items.data ?? []).filter((x) => x.kind !== "price").length ? (
        <table style={{ marginBottom: 12 }}>
          <thead><tr><th>#</th><th>{L("خيارات إضافية مع الطلبية", "Extra options", "תוספות")}</th><th>{L("المواصفات", "Specs", "מפרט")}</th></tr></thead>
          <tbody>{(items.data ?? []).filter((x) => x.kind !== "price").map((x, k) => <tr key={x.id}><td>{k + 1}</td><td><b>{x.name}</b></td><td>{x.spec ?? "—"}</td></tr>)}</tbody>
        </table>
      ) : null}

      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
        {costs ? (
          <div style={{ ...box, minWidth: 220 }}>
            <b>{L("التكاليف (نسخة داخلية)", "Costs (internal)", "עלויות (פנימי)")}</b>
            <div className="rowb"><span>{L("تكلفة الخشب", "Wood cost", "עלות עץ")}</span><span className="num">{fmt(o.wood_cost)} ₪</span></div>
            <div className="rowb"><span>{L("تكلفة القماش", "Fabric cost", "עלות בד")}</span><span className="num">{fmt(o.fabric_cost)} ₪</span></div>
            <div className="rowb"><b>{L("الربح المتوقع", "Expected profit", "רווח צפוי")}</b><b className="num">{fmt(o.expected_profit)} ₪</b></div>
          </div>
        ) : <span />}
        <div style={{ minWidth: "min(100%, 300px)", display: "flex", flexDirection: "column", gap: 6 }}>
          {(items.data ?? []).filter((x) => x.kind === "price").map((x) => <div key={x.id} className="rowb"><span>{x.name}</span><span className="num">{fmt(x.price)} ₪</span></div>)}
          <div className="rowb" style={{ background: "var(--br)", color: "#fff", borderRadius: 10, padding: "9px 14px" }}><b>{(items.data ?? []).some((x) => x.kind === "price") ? "Total" : L("سعر بيع الطلبية", "Order price", "מחיר הזמנה")}</b><b className="num" style={{ fontSize: 18 }}>{fmt(o.sale_price)} ₪</b></div>
          {(pays.data ?? []).map((p) => <div key={p.id} className="rowb sub" style={{ color: "#2f7d5b" }}><span>{p.note === "عربون" ? L("عربون", "Deposit", "מקדמה") : L("دفعة", "Payment", "תשלום")} {(PM[p.method] ?? [p.method, p.method, p.method])[lang === "en" ? 1 : lang === "he" ? 2 : 0]} <span className="num">{p.paid_on}</span></span><span className="num">− {fmt(p.amount)} ₪</span></div>)}
          <div className="rowb"><b>{L("الرصيد المتبقي", "Balance", "יתרה")}</b><b className="num">{fmt(o.remaining)} ₪</b></div>
        </div>
      </div>

      {o.notes && me.role === "gm" ? <div style={{ marginTop: 12 }}><span className="sub">{L("ملاحظات", "Notes", "הערות")}: </span>{o.notes}</div> : null}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 34, gap: 16, flexWrap: "wrap" }}>
        {qr ? <div style={{ width: 80, height: 80, border: "1.5px solid #2a1f17", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 12, textAlign: "center" }}>QR<br />{o.code}</div> : <span />}
        <div style={{ display: "flex", flexDirection: "column", gap: 22, fontSize: 13 }}>
          <span>{L("توقيع الزبون", "Customer signature", "חתימת לקוח")}: ______________</span>
          {stamp ? <span>{L("ختم وتوقيع الشركة", "Company stamp & signature", "חותמת וחתימה")}: ______________</span> : null}
        </div>
      </div>
      <div className="rowb sub" style={{ borderTop: "1px solid #E4D9C7", marginTop: 16, paddingTop: 8 }}><span>{L("شكراً لتعاملكم", "Thank you", "תודה")} — {L(co.name, "Othman Kharousheh Furniture", "רהיטי עות'מאן ח'רושה")}</span><span>{L("صفحة 1 من 1", "Page 1 of 1", "עמוד 1 מתוך 1")}</span></div>
    </div>
  );

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0,250px) minmax(0,1fr)", alignItems: "start" }}>
      <div className="card noprint">
        <h2>إعدادات الطباعة</h2>
        <div className="fld">اللغة<div className="fl">{([["ar", "العربية"], ["en", "English"], ["he", "עברית"]] as const).map(([k, l]) => <Link key={k} href={q("lang", k)} className={`pill${lang === k ? " on" : ""}`}>{l}</Link>)}</div></div>
        <Link href={q("stamp", stamp ? "0" : "1")} className="chk">{stamp ? "☑" : "☐"} الختم والتوقيع</Link>
        <Link href={q("qr", qr ? "0" : "1")} className="chk">{qr ? "☑" : "☐"} رمز QR</Link>
        <Link href={q("costs", costs ? "0" : "1")} className="chk">{costs ? "☑" : "☐"} إظهار التكاليف والربح (نسخة داخلية)</Link>
        <div className="fld">عدد النسخ<div className="fl"><Link href={q("copies", "1")} className={`pill${copies === 1 ? " on" : ""}`}>1</Link><Link href={q("copies", "2")} className={`pill${copies === 2 ? " on" : ""}`}>2 — الأصل ونسخة</Link></div></div>
        <PrintButton label="🖨 طباعة / حفظ PDF" />
        <Link href={`/orders/${id}`} className="btn">رجوع للطلبية</Link>
      </div>
      <div style={{ minWidth: 0 }}>
        <Sheet copy={copies === 2 ? L("الأصل", "Original", "מקור") : undefined} />
        {copies === 2 ? <Sheet copy={L("نسخة", "Copy", "העתק")} /> : null}
      </div>
    </div>
  );
}
