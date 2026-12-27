import { monthRange } from "@/lib/finance";
import { today } from "@/lib/format";
import { db } from "@/lib/supabase/server";

export type Employee = {
  id: string; name: string; job: string | null; dept: string | null; phone: string | null; base_salary: number; allowance: number; active: boolean; created_at: string;
  national_id: string | null; birth_date: string | null; address: string | null; email: string | null; hire_date: string | null; manager_id: string | null;
  employment_type: string; work_start: string; work_end: string; daily_hours: number; work_days: number; weekly_off: number; late_grace: number;
  probation: boolean; probation_months: number | null; annual_leave: number; sick_leave: number; fingerprint_id: string | null; staff_id: string | null;
  emergency_phone: string | null; notes: string | null;
};
export type AttRow = { employee_id: string; day: string; status: string; value: number; note: string | null; in_time: string | null; out_time: string | null };
export type Punch = { employee_id: string | null; at: string };
export type LeaveRow = { id: string; employee_id: string; from_day: string; days: number; type: string; status: string; reason: string | null; requested_by: string | null; decided_by: string | null; decided_at: string | null; created_at: string };

export const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const EMP_TYPES: Record<string, string> = { full: "دوام كامل", part: "دوام جزئي", daily: "مياومة", contract: "عقد مؤقت" };
export const DEPARTMENTS = ["المنجرة — النجارة", "المنجرة — القصيص", "المنجرة — الخياطة", "المنجرة — التجهيز والتغليف", "المخازن", "التوصيل", "المبيعات", "المحاسبة", "الدعم الفني", "الإدارة"];
/** Leave types that come out of the annual balance / sick balance / are unpaid. */
export const ANNUAL_TYPES = ["سنوية", "طارئة"];
export const SICK_TYPES = ["مرضية"];
export const UNPAID_TYPES = ["بدون راتب"];

const tz = "Asia/Jerusalem";
const localDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));
const localTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const toMin = (t: string | null | undefined) => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
export const hhmm = (min: number | null) => (min == null ? "—" : `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(Math.round(min % 60)).padStart(2, "0")}`);
export const hrs = (min: number) => `${(Math.round((min / 60) * 10) / 10).toLocaleString("en-US")} س`;

/** Time with the company: «3 سنوات و4 أشهر». */
export function tenure(from: string | null, to = today()): string {
  if (!from) return "—";
  let months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
  if (Number(to.slice(8, 10)) < Number(from.slice(8, 10))) months--;
  if (months < 0) return "لسا ما بلّش";
  const y = Math.floor(months / 12), m = months % 12;
  if (!y && !m) {
    const d = Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
    return `${d} ${d === 1 ? "يوم" : d <= 10 ? "أيام" : "يوم"}`;
  }
  return [y ? `${y} ${y === 1 ? "سنة" : y === 2 ? "سنتين" : y <= 10 ? "سنوات" : "سنة"}` : "", m ? `${m} ${m === 1 ? "شهر" : m <= 10 ? "أشهر" : "شهر"}` : ""].filter(Boolean).join(" و");
}
export function probationEnd(e: Pick<Employee, "probation" | "probation_months" | "hire_date">): string | null {
  if (!e.probation || !e.probation_months || !e.hire_date) return null;
  const d = new Date(e.hire_date + "T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + e.probation_months);
  return d.toISOString().slice(0, 10);
}

export type DayRec = {
  day: string; wd: number; off: boolean; future: boolean; before: boolean;
  leave: string | null; absent: boolean; present: boolean; manual: boolean;
  inMin: number | null; outMin: number | null; worked: number; late: number; ot: number; punches: number;
};

/** One employee's month, day by day, from device punches + manual rows + approved leaves. */
export function monthDays(e: Employee, month: string, punches: Punch[], att: AttRow[]): DayRec[] {
  const { from, to } = monthRange(month);
  const t = today();
  const byDay = new Map<string, number[]>();
  punches.filter((p) => p.employee_id === e.id).forEach((p) => {
    const d = localDay(p.at);
    const m = toMin(localTime(p.at))!;
    byDay.set(d, [...(byDay.get(d) ?? []), m]);
  });
  const attBy = new Map(att.filter((a) => a.employee_id === e.id).map((a) => [a.day, a]));
  const start = toMin(e.work_start) ?? 480, end = toMin(e.work_end) ?? 1020;
  const out: DayRec[] = [];
  for (let d = from; d <= to; d = next(d)) {
    const wd = new Date(d + "T12:00:00Z").getUTCDay();
    const off = wd === Number(e.weekly_off);
    const future = d > t, before = !!e.hire_date && d < e.hire_date;
    const a = attBy.get(d);
    const ps = (byDay.get(d) ?? []).sort((x, y) => x - y);
    let inMin: number | null = null, outMin: number | null = null, manual = false;
    if (a?.status === "p" && (a.in_time || a.out_time)) { inMin = toMin(a.in_time); outMin = toMin(a.out_time); manual = true; }
    else if (ps.length) { inMin = ps[0]; outMin = ps.length > 1 ? ps[ps.length - 1] : null; }
    const leave = a?.status === "v" ? a.note || "إجازة" : null;
    const present = inMin != null && !leave;
    const worked = present && outMin != null && outMin > inMin! ? outMin - inMin! : 0;
    const late = present && !off ? Math.max(0, inMin! - start - Number(e.late_grace)) : 0;
    // الإضافي: كل الدوام بيوم العطلة، وبالأيام العادية اللي بعد نهاية الدوام
    const ot = present ? (off ? worked : outMin != null ? Math.max(0, outMin - end) : 0) : 0;
    const absent = !present && !leave && !off && !future && !before && (a?.status === "a" || d < t);
    out.push({ day: d, wd, off, future, before, leave, absent, present, manual, inMin, outMin, worked, late, ot, punches: ps.length });
  }
  return out;
}
function next(d: string) { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }

export type MonthSum = ReturnType<typeof summarize>;
/** Totals and salary for the month. Hourly rate = base ÷ (work days × daily hours); overtime ×1.5; absence and unpaid leave by the day rate. */
export function summarize(e: Employee, days: DayRec[]) {
  const base = Number(e.base_salary) || 0, allow = Number(e.allowance) || 0;
  const dayRate = base / (Number(e.work_days) || 26), hourRate = dayRate / (Number(e.daily_hours) || 8);
  const presentDays = days.filter((d) => d.present).length;
  const worked = days.reduce((a, d) => a + d.worked, 0), late = days.reduce((a, d) => a + d.late, 0), ot = days.reduce((a, d) => a + d.ot, 0);
  const absent = days.filter((d) => d.absent).length;
  const leaveDays = days.filter((d) => d.leave);
  const annual = leaveDays.filter((d) => ANNUAL_TYPES.includes(d.leave!)).length;
  const sick = leaveDays.filter((d) => SICK_TYPES.includes(d.leave!)).length;
  const unpaid = leaveDays.filter((d) => UNPAID_TYPES.includes(d.leave!)).length;
  const otPay = (ot / 60) * hourRate * 1.5, latePay = (late / 60) * hourRate, absPay = absent * dayRate, unpaidPay = unpaid * dayRate;
  const deductions = latePay + absPay + unpaidPay;
  const net = Math.max(0, base + allow + otPay - deductions);
  return { base, allow, dayRate, hourRate, presentDays, worked, late, ot, absent, leaves: leaveDays.length, annual, sick, unpaid, otPay, latePay, absPay, unpaidPay, deductions, net };
}

/** Leave balance for the calendar year of `day`. */
export function leaveBalance(e: Employee, leaves: LeaveRow[], day = today()) {
  const y = day.slice(0, 4);
  const mine = leaves.filter((l) => l.employee_id === e.id && l.status === "ok" && l.from_day.startsWith(y));
  const usedAnnual = mine.filter((l) => ANNUAL_TYPES.includes(l.type)).reduce((a, l) => a + l.days, 0);
  const usedSick = mine.filter((l) => SICK_TYPES.includes(l.type)).reduce((a, l) => a + l.days, 0);
  return { annual: Number(e.annual_leave), usedAnnual, leftAnnual: Number(e.annual_leave) - usedAnnual, sick: Number(e.sick_leave), usedSick, leftSick: Number(e.sick_leave) - usedSick };
}

/** Everything needed for a month: employees, punches, manual rows, leaves of the year. */
export async function hrMonth(month: string, empId?: string) {
  const { from, to } = monthRange(month);
  const sb = await db();
  const pad = (d: string, n: number) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString(); };
  let eq = sb.from("kh_employees").select("*").order("name");
  let pq = sb.from("kh_punches").select("employee_id, at").gte("at", pad(from, -1)).lt("at", pad(to, 2)).limit(50000);
  let aq = sb.from("kh_attendance").select("employee_id, day, status, value, note, in_time, out_time").gte("day", from).lte("day", to);
  let lq = sb.from("kh_leaves").select("*").gte("from_day", `${month.slice(0, 4)}-01-01`).lte("from_day", `${month.slice(0, 4)}-12-31`);
  if (empId) { eq = eq.eq("id", empId); pq = pq.eq("employee_id", empId); aq = aq.eq("employee_id", empId); lq = lq.eq("employee_id", empId); }
  const [e, p, a, l, pr] = await Promise.all([eq, pq, aq, lq, sb.from("kh_payroll").select("employee_id, net, approved_by, approved_at").eq("month", month)]);
  return {
    employees: (e.data ?? []) as Employee[], punches: (p.data ?? []) as Punch[], att: (a.data ?? []) as AttRow[],
    leaves: (l.data ?? []) as LeaveRow[], payroll: new Map((pr.data ?? []).map((x) => [x.employee_id as string, x])),
  };
}

export type GratRow = { id: string; employee_id: string; year_no: number; due_date: string; amount: number; note: string | null };
export type AdvRow = { id: string; employee_id: string; kind: "advance" | "gratuity"; amount: number; paid_on: string; note: string | null; created_by: string | null };

/** Anniversary date of year n of service (n = 1 → one year after hiring). */
export function anniversary(hire: string, n: number): string {
  const d = new Date(hire + "T12:00:00Z");
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
}

/** أتعاب الموظف: سنة بسنة من تاريخ التعيين، مع السلف والمسحوب من الأتعاب. */
export function gratuityOf(e: Pick<Employee, "hire_date">, grat: GratRow[], adv: AdvRow[], day = today()) {
  const hire = e.hire_date;
  let done = 0;
  if (hire) while (anniversary(hire, done + 1) <= day) done++;
  const byYear = new Map(grat.map((g) => [g.year_no, g]));
  const maxYear = Math.max(done + 1, ...grat.map((g) => g.year_no), 1);
  const years = hire ? Array.from({ length: maxYear }, (_, i) => {
    const n = i + 1, g = byYear.get(n);
    return { n, due: g?.due_date ?? anniversary(hire, n), amount: Number(g?.amount ?? 0), note: g?.note ?? null, set: !!g, reached: anniversary(hire, n) <= day };
  }) : [];
  const earned = years.filter((y) => y.reached).reduce((a, y) => a + y.amount, 0);
  const drawn = adv.filter((a) => a.kind === "gratuity").reduce((a, x) => a + Number(x.amount), 0);
  const advances = adv.filter((a) => a.kind === "advance").reduce((a, x) => a + Number(x.amount), 0);
  const next = years.find((y) => !y.reached) ?? null;
  return { done, years, earned, drawn, advances, balance: earned - drawn - advances, next };
}
