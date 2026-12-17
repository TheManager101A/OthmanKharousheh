import { hrMonth, leaveBalance, monthDays, summarize } from "@/lib/hr";

/** One row per employee for the monthly attendance & salary sheet (جرد الدوام / مسير الرواتب). */
export async function monthSheet(month: string) {
  const d = await hrMonth(month);
  const rows = d.employees.filter((e) => e.active || d.payroll.has(e.id)).map((e) => {
    const s = summarize(e, monthDays(e, month, d.punches, d.att));
    return { e, s, bal: leaveBalance(e, d.leaves, `${month}-28`), approved: d.payroll.get(e.id) ?? null };
  });
  const total = rows.reduce((a, r) => a + r.s.net, 0);
  return { rows, total };
}
