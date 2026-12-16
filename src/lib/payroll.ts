export type Att = { employee_id: string; day: string; status: string; value: number };
export type Emp = { id: string; name: string; job: string | null; dept: string | null; base_salary: number; allowance: number };

/** Monthly pay from attendance: overtime ×1.5 of the hourly rate (base/208), lateness by the minute, absence base/26 per day. */
export function computePay(e: Emp, att: Att[]) {
  const base = Number(e.base_salary), allow = Number(e.allowance);
  const hr = base / 208;
  let ot = 0, late = 0, ab = 0, lv = 0;
  att.filter((a) => a.employee_id === e.id).forEach((a) => {
    if (a.status === "o") ot += Number(a.value) || 0;
    else if (a.status === "l") late += Number(a.value) || 0;
    else if (a.status === "a") ab++;
    else if (a.status === "v") lv++;
  });
  const otPay = ot * hr * 1.5, latePay = (late / 60) * hr, abPay = (ab * base) / 26;
  const deductions = latePay + abPay;
  return { base, allow, ot, late, ab, lv, otPay, latePay, abPay, deductions, net: base + allow + otPay - deductions };
}
