import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, PrintButton, Submit } from "@/components/forms";
import { Money, Opts, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { monthRange } from "@/lib/finance";
import { today } from "@/lib/format";
import { ATT_STATUS } from "@/lib/meta";
import { computePay } from "@/lib/payroll";
import { db } from "@/lib/supabase/server";
import { saveAttendance } from "../../actions";

const BG: Record<string, string> = { p: "#e3f1ea", l: "#f8ebd0", a: "#f6e3e3", o: "#e2ecf5", v: "#eae3f5", off: "#efe6d6" };
const WD = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

/** Attendance calendar + payslip for one employee (from the design file). */
export default async function EmployeePay({ params, searchParams }: { params: Promise<{ emp: string }>; searchParams: Promise<{ m?: string; d?: string }> }) {
  const me = await requireModule("hr");
  const { emp } = await params;
  const sp = await searchParams;
  const r = monthRange(sp.m);
  const sb = await db();
  const [{ data: e }, { data: att }, { data: appr }, co] = await Promise.all([
    sb.from("kh_employees").select("*").eq("id", emp).maybeSingle(),
    sb.from("kh_attendance").select("employee_id, day, status, value, note").eq("employee_id", emp).gte("day", r.from).lte("day", r.to),
    sb.from("kh_payroll").select("*").eq("employee_id", emp).eq("month", r.month).maybeSingle(),
    company(),
  ]);
  if (!e) notFound();
  const p = computePay(e, att ?? []);
  const t = today();
  const map = new Map((att ?? []).map((a) => [a.day, a]));
  const days = Array.from({ length: Number(r.to.slice(8)) }, (_, i) => `${r.month}-${String(i + 1).padStart(2, "0")}`);
  const lead = (new Date(r.from + "T12:00:00Z").getUTCDay() + 1) % 7;
  const ed = canEdit(me, "hr");
  const sel = sp.d && days.includes(sp.d) ? sp.d : null;
  const lines: [string, number][] = [["الراتب الأساسي", p.base], ["البدلات", p.allow], [`الإضافي (${p.ot} س × 1.5)`, p.otPay], [`خصم التأخير (${p.late} د)`, -p.latePay], [`خصم الغياب (${p.ab} يوم)`, -p.abPay]];

  return (
    <>
      <div className="ph noprint">
        <div><h1>{e.name}</h1><p>{e.job ?? ""} · {r.month}</p></div>
        <div className="acts">
          <form method="get" className="fl"><input className="inp" type="month" name="m" defaultValue={r.month} style={{ height: 32 }} /><button className="btn sm">عرض</button></form>
          <PrintButton label="🖨 طباعة الكشف" /><Link href={`/hr/payroll?m=${r.month}`} className="btn">رجوع للمسير</Link>
        </div>
      </div>
      <div className="grid g2">
        <div className="card noprint">
          <h2>تقويم الدوام</h2>
          <div className="cal">
            {WD.map((w) => <span key={w} className="dh">{w}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={"x" + i} />)}
            {days.map((d) => {
              const fri = new Date(d + "T12:00:00Z").getUTCDay() === 5;
              const a = map.get(d);
              const s = fri ? "off" : a?.status ?? (d > t ? "" : "p");
              const label = a?.status === "l" ? `${Number(a.value)}د` : a?.status === "o" ? `${Number(a.value)}س` : "";
              const inner = <><b>{Number(d.slice(8))}</b>{label ? <small style={{ fontSize: 10 }}>{label}</small> : null}</>;
              const style = { aspectRatio: "1.15", borderRadius: 10, border: sel === d ? "2px solid var(--br)" : "1px solid var(--bd)", background: s ? BG[s] : "#fff", display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", fontSize: 13, opacity: d > t ? 0.4 : 1 };
              return ed && !fri && d <= t ? <Link key={d} href={`/hr/payroll/${emp}?m=${r.month}&d=${d}`} style={style}>{inner}</Link> : <span key={d} style={style}>{inner}</span>;
            })}
          </div>
          <div className="fl">{Object.entries(ATT_STATUS).map(([k, v]) => <Tag key={k} tone={v.tone}>{v.label}</Tag>)}</div>
          {sel ? (
            <ActionForm action={saveAttendance}>
              <input type="hidden" name="employee_id" value={emp} /><input type="hidden" name="day" value={sel} />
              <b>تعديل يوم {sel}</b>
              <div className="frm">
                <label className="fld">الحالة<select className="sel" name="status" defaultValue={map.get(sel)?.status ?? "p"}><Opts list={Object.entries(ATT_STATUS).map(([k, v]) => [k, v.label])} /></select></label>
                <label className="fld">دقائق التأخير / ساعات الإضافي<input className="inp" type="number" min="0" step="any" name="value" defaultValue={Number(map.get(sel)?.value ?? 0)} /></label>
              </div>
              <Submit>حفظ</Submit>
            </ActionForm>
          ) : <span className="sub">{ed ? "اضغط على يوم لتعديل حالته." : ""}</span>}
        </div>
        <div className="card sheet" style={{ maxWidth: "none" }}>
          <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 10 }}><b style={{ fontSize: 17 }}>{co.name}</b><b>كشف راتب — {r.month}</b></div>
          <div className="rowb sub"><span>{e.name} — {e.job ?? ""}</span><span>غياب {p.ab} · إجازة {p.lv}</span></div>
          {lines.map(([l, v]) => <div key={l} className="rowb"><span>{l}</span><b style={{ color: v < 0 ? "var(--er)" : undefined }}>{v < 0 ? "− " : ""}<Money v={Math.abs(v)} /></b></div>)}
          <hr className="sep" />
          <div className="rowb"><b>صافي الراتب</b><b style={{ fontSize: 22 }}><Money v={appr ? appr.net : p.net} /></b></div>
          {appr ? <Tag tone="ok">معتمد — {appr.approved_by}</Tag> : <Tag tone="wn">للمراجعة</Tag>}
          <div className="rowb" style={{ marginTop: 30 }}><span>توقيع الموظف: ________</span><span>توقيع المحاسب: ________</span></div>
        </div>
      </div>
    </>
  );
}
