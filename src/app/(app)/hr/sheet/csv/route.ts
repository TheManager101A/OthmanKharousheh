import { canView, getMe } from "@/lib/auth";
import { monthRange } from "@/lib/finance";
import { monthSheet } from "@/lib/hr-sheet";

const r2 = (n: number) => Math.round(n * 100) / 100;
const cell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** جرد الدوام كملف CSV بيفتح بالإكسل. */
export async function GET(req: Request) {
  const me = await getMe();
  if (!me || !canView(me, "hr")) return new Response("forbidden", { status: 403 });
  const { month } = monthRange(new URL(req.url).searchParams.get("m") ?? undefined);
  const { rows, total } = await monthSheet(month);
  const head = ["الموظف", "رقم الهوية", "الوظيفة", "القسم", "أيام الدوام", "ساعات الدوام", "ساعات إضافية", "تأخير (دقائق)", "أيام غياب", "إجازة سنوية/طارئة", "إجازة مرضية", "إجازة بدون راتب", "الراتب الأساسي", "البدلات", "بدل الإضافي", "الخصومات", "صافي الراتب"];
  const lines = rows.map(({ e, s }) => [e.name, e.national_id ?? "", e.job ?? "", e.dept ?? "", s.presentDays, r2(s.worked / 60), r2(s.ot / 60), s.late, s.absent, s.annual, s.sick, s.unpaid, r2(s.base), r2(s.allow), r2(s.otPay), r2(s.deductions), r2(s.net)]);
  lines.push(["المجموع", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", r2(total)]);
  const body = "\ufeff" + [head, ...lines].map((l) => l.map(cell).join(",")).join("\r\n");
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="attendance-${month}.csv"` } });
}
