import { dshow, fmt } from "@/lib/format";

/** ورقة فاتورة (مبيعات أو مشتريات) قابلة للطباعة. */
export function InvoiceSheet({ title, no, date, co, party, partyLabel, lines, total, paid, note }: { title: string; no: number; date: string; co: { name: string; phone?: string | null; address?: string | null }; party: string; partyLabel: string; lines: { d: string; q: number; u: string | null; p: number }[]; total: number; paid: number; note?: string | null }) {
  return (
    <div className="sheet">
      <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 10, marginBottom: 12 }}>
        <div><b style={{ fontSize: 18 }}>{co.name}</b><div className="sub">{[co.phone, co.address].filter(Boolean).join(" · ")}</div></div>
        <div style={{ textAlign: "end" }}><b style={{ color: "#8A6528", fontSize: 19 }}>{title}</b><div className="num"><b>#{no}</b> · {dshow(date)}</div></div>
      </div>
      <div style={{ marginBottom: 10 }}><span className="sub">{partyLabel}: </span><b>{party}</b></div>
      <table>
        <thead><tr><th>#</th><th>الصنف / الوصف</th><th>الكمية</th><th>الوحدة</th><th>السعر</th><th>المجموع</th></tr></thead>
        <tbody>{lines.map((l, i) => <tr key={i}><td>{i + 1}</td><td>{l.d}</td><td className="num">{fmt(l.q)}</td><td>{l.u ?? ""}</td><td className="num">{fmt(l.p)}</td><td className="num">{fmt(l.q * l.p)}</td></tr>)}</tbody>
        <tfoot>
          <tr style={{ fontWeight: 700 }}><td colSpan={5}>الإجمالي</td><td className="num">{fmt(total)} ₪</td></tr>
          <tr><td colSpan={5}>المدفوع</td><td className="num">{fmt(paid)} ₪</td></tr>
          <tr style={{ fontWeight: 700 }}><td colSpan={5}>الباقي</td><td className="num">{fmt(Math.max(0, total - paid))} ₪</td></tr>
        </tfoot>
      </table>
      {note ? <div className="sub" style={{ marginTop: 10 }}>ملاحظات: {note}</div> : null}
    </div>
  );
}
