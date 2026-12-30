"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canAppr, guard } from "@/lib/auth";
import { hrMonth, monthDays, summarize } from "@/lib/hr";
import { monthRange } from "@/lib/finance";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);
const orNull = (v: string) => (v === "" ? null : v);
const refresh = () => { revalidatePath("/hr", "layout"); revalidatePath("/dash", "layout"); };

function employeeRow(fd: FormData) {
  const probation = str(fd, "probation") === "on";
  return {
    name: str(fd, "name"), national_id: orNull(str(fd, "national_id")), birth_date: orNull(str(fd, "birth_date")),
    phone: orNull(str(fd, "phone")), emergency_phone: orNull(str(fd, "emergency_phone")), email: orNull(str(fd, "email")), address: orNull(str(fd, "address")),
    job: orNull(str(fd, "job")), dept: orNull(str(fd, "dept")), manager_id: orNull(str(fd, "manager_id")), employment_type: str(fd, "employment_type") || "full",
    hire_date: orNull(str(fd, "hire_date")), probation, probation_months: probation ? Math.max(1, Math.round(num(fd, "probation_months")) || 3) : null,
    base_salary: num(fd, "base_salary"), allowance: num(fd, "allowance"),
    work_start: str(fd, "work_start") || "08:00", work_end: str(fd, "work_end") || "17:00", daily_hours: num(fd, "daily_hours") || 9,
    work_days: Math.round(num(fd, "work_days")) || 26, weekly_off: Number(str(fd, "weekly_off") || 5), late_grace: Math.round(num(fd, "late_grace")),
    annual_leave: num(fd, "annual_leave"), sick_leave: num(fd, "sick_leave"),
    fingerprint_id: orNull(str(fd, "fingerprint_id")), notes: orNull(str(fd, "notes")),
  };
}

export async function saveEmployee(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("hr", "e");
  const row = employeeRow(fd);
  const bad = (field: string, error: string): FS => ({ error, field });
  if (row.name.split(/\s+/).filter(Boolean).length < 2) return bad("name", "اكتب اسم الموظف كامل (الاسم الرباعي): الاسم الأول، الأب، الجد، العائلة");
  if (row.national_id && !/^\d{9}$/.test(row.national_id)) return bad("national_id", "رقم الهوية لازم يكون 9 أرقام");
  if (row.phone && !/^\+?[\d\s-]{9,15}$/.test(row.phone)) return bad("phone", "رقم الجوال غير صحيح، مثال: 0599123456");
  if (row.emergency_phone && !/^\+?[\d\s-]{9,15}$/.test(row.emergency_phone)) return bad("emergency_phone", "رقم الطوارئ غير صحيح، مثال: 0599123456");
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) return bad("email", "اكتب إيميل صحيح، مثال: name@kharousheh.ps");
  if (!(row.base_salary >= 0)) return bad("base_salary", "الراتب لازم يكون رقم 0 أو أكثر");
  if (row.work_start >= row.work_end) return bad("work_end", "نهاية الدوام لازم تكون بعد بدايته");
  const sb = await db();
  const id = str(fd, "id");
  if (id && row.manager_id === id) return bad("manager_id", "الموظف ما بصير يكون تابع لحاله");
  if (row.fingerprint_id) {
    let q = sb.from("kh_employees").select("id, name").eq("fingerprint_id", row.fingerprint_id);
    if (id) q = q.neq("id", id);
    const { data: dup } = await q.maybeSingle();
    if (dup) return bad("fingerprint_id", `رقم البصمة هاد مسجّل للموظف «${dup.name}» — اكتب رقم ثاني`);
  }

  // صلاحية دخول على النظام — بس المدير العام. الحساب بينعمل قبل حفظ الموظف، عشان لو صار غلط ما ينحفظ الموظف مرتين
  let uid: string | null = null;
  if (str(fd, "access") === "on") {
    if (!canAppr(me, "settings")) return bad("access", "إعطاء صلاحية دخول على النظام بس للمدير العام");
    const email = str(fd, "login_email") || row.email || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("login_email", "اكتب إيميل دخول صحيح، مثال: name@kharousheh.ps");
    if (str(fd, "password").length < 8) return bad("password", "كلمة المرور لازم 8 أحرف على الأقل");
    const { data, error } = await sb.rpc("kh_create_staff", { p_email: email, p_name: row.name, p_role: str(fd, "role") || "factory", p_password: str(fd, "password"), p_phone: row.phone ?? "" });
    if (error) {
      if (error.message.includes("email_exists")) return bad("login_email", "الإيميل هاد إله حساب على النظام — اكتب إيميل ثاني");
      if (error.message.includes("weak_password")) return bad("password", "كلمة المرور ضعيفة — لازم 8 أحرف على الأقل");
      if (error.message.includes("invalid_email")) return bad("login_email", "الإيميل غير صحيح");
      return bad("login_email", "ما قدرت أعمل حساب الدخول — جرّب مرة ثانية");
    }
    uid = data as string;
  }

  const res = id ? await sb.from("kh_employees").update(row).eq("id", id).select("id").single() : await sb.from("kh_employees").insert(row).select("id").single();
  if (res.error || !res.data) {
    if (res.error?.code === "23505") return bad("fingerprint_id", "رقم البصمة مستخدم لموظف ثاني");
    return { error: uid ? "انعمل حساب الدخول بس ما قدرت أحفظ بيانات الموظف — تواصل مع المدير" : "ما قدرت أحفظ بيانات الموظف — جرّب مرة ثانية" };
  }
  const empId = res.data.id as string;
  if (uid) {
    const { data: st } = await sb.from("kh_staff").select("id").eq("auth_user_id", uid).maybeSingle();
    if (st) await sb.from("kh_employees").update({ staff_id: st.id, email: row.email ?? (str(fd, "login_email") || null) }).eq("id", empId);
  }
  refresh();
  revalidatePath("/settings", "layout");
  redirect(id ? `/hr/employees/${empId}?saved=1` : `/hr/employees/${empId}?created=1`);
}

export async function toggleEmployee(fd: FormData) {
  await guard("hr", "e");
  const sb = await db();
  await sb.from("kh_employees").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  refresh();
}

/** Manual attendance for a day: times, absent, or clear back to the device. */
export async function saveAttendance(_p: FS, fd: FormData): Promise<FS> {
  await guard("hr", "e");
  const emp = str(fd, "employee_id"), day = str(fd, "day"), status = str(fd, "status") || "p";
  if (!emp || !day) return { error: "اختار الموظف والتاريخ" };
  const sb = await db();
  if (status === "clear") {
    await sb.from("kh_attendance").delete().eq("employee_id", emp).eq("day", day).neq("status", "v");
  } else if (status === "a") {
    const { error } = await sb.from("kh_attendance").upsert({ employee_id: emp, day, status: "a", value: 0, note: orNull(str(fd, "note")), in_time: null, out_time: null }, { onConflict: "employee_id,day" });
    if (error) return { error: "ما قدرت أحفظ" };
  } else {
    if (!str(fd, "in_time")) return { error: "اكتب ساعة الدخول" };
    const { error } = await sb.from("kh_attendance").upsert({ employee_id: emp, day, status: "p", value: 0, note: orNull(str(fd, "note")), in_time: str(fd, "in_time"), out_time: orNull(str(fd, "out_time")) }, { onConflict: "employee_id,day" });
    if (error) return { error: "ما قدرت أحفظ" };
  }
  refresh();
  return { ok: "انحفظ الدوام" };
}

/** Import a fingerprint-device export (ZKTeco attlog .dat / .txt / .csv): employee device ID + date + time per line. */
export async function importPunches(_p: FS, fd: FormData): Promise<FS> {
  await guard("hr", "e");
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "اختار ملف الجهاز" };
  if (file.size > 3_500_000) return { error: "الملف كبير — صدّر فترة أقصر من الجهاز" };
  const text = await file.text();
  const sb = await db();
  const { data: emps } = await sb.from("kh_employees").select("id, fingerprint_id").not("fingerprint_id", "is", null);
  const map = new Map((emps ?? []).map((e) => [String(e.fingerprint_id).trim(), e.id as string]));
  const rows: { fp_id: string; employee_id: string | null; at: string; source: string }[] = [];
  const unknown = new Set<string>();
  let bad = 0;
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    const id = l.split(/[\t,;]|\s{2,}|\s/)[0]?.replace(/^"|"$/g, "").trim();
    let date: string | null = null;
    const iso = l.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    const dmy = l.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (iso) date = `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
    else if (dmy) date = `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
    const tm = l.match(/(?:^|[\sT,;])(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!id || !date || !tm || !/^\w+$/.test(id)) { bad++; continue; }
    const time = `${tm[1].padStart(2, "0")}:${tm[2]}:${tm[3] ?? "00"}`;
    const emp = map.get(id) ?? null;
    if (!emp) unknown.add(id);
    rows.push({ fp_id: id, employee_id: emp, at: `${date} ${time} Asia/Jerusalem`, source: "device" });
  }
  if (!rows.length) return { error: "ما لقيت ولا بصمة بالملف — تأكد إنه ملف سجل الحضور من الجهاز" };
  let saved = 0;
  for (let i = 0; i < rows.length; i += 1000) {
    const { data, error } = await sb.from("kh_punches").upsert(rows.slice(i, i + 1000), { onConflict: "fp_id,at", ignoreDuplicates: true }).select("id");
    if (error) return { error: `انحفظ ${saved} بصمة، وصار خطأ بالباقي` };
    saved += data?.length ?? 0;
  }
  refresh();
  const extra = [bad ? `${bad} سطر ما انقرأ` : "", unknown.size ? `أرقام بصمة مش مربوطة بموظف: ${[...unknown].slice(0, 12).join("، ")}` : ""].filter(Boolean).join(" — ");
  return { ok: `انقرأت ${rows.length} بصمة، انضاف منها ${saved} جديدة${extra ? ` — ${extra}` : ""}` };
}

/** Link punches that came in before the employee had a fingerprint ID. */
export async function relinkPunches() {
  await guard("hr", "e");
  const sb = await db();
  const { data: emps } = await sb.from("kh_employees").select("id, fingerprint_id").not("fingerprint_id", "is", null);
  for (const e of emps ?? []) await sb.from("kh_punches").update({ employee_id: e.id }).eq("fp_id", e.fingerprint_id).is("employee_id", null);
  refresh();
}

export async function requestLeave(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("hr", "e");
  const emp = str(fd, "employee_id"), from = str(fd, "from_day"), to = str(fd, "to_day");
  const days = to ? Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1 : Math.round(num(fd, "days"));
  if (!emp || !from || !(days > 0)) return { error: "اختار الموظف وتاريخ البداية والنهاية" };
  const type = str(fd, "type") || "سنوية";
  const sb = await db();
  const { data: l, error } = await sb.from("kh_leaves").insert({ employee_id: emp, from_day: from, days, type, reason: orNull(str(fd, "reason")), requested_by: me.name }).select("id").single();
  if (error || !l) return { error: "ما قدرت أسجّل الطلب" };
  const { data: e } = await sb.from("kh_employees").select("name").eq("id", emp).maybeSingle();
  await sb.from("kh_decisions").insert({ kind: "leave", title: `طلب إجازة ${type} — ${e?.name ?? ""} (${days} أيام من ${from})`, requested_by: me.name, leave_id: l.id });
  refresh();
  redirect("/hr/leaves?sent=1");
}

export async function decideLeave(fd: FormData) {
  await guard("hr", "m");
  const sb = await db();
  await sb.rpc("kh_decide_leave", { p_leave: str(fd, "id"), p_ok: str(fd, "ok") === "1" });
  refresh();
}

export async function cancelLeave(fd: FormData) {
  await guard("hr", "e");
  const sb = await db();
  await sb.from("kh_leaves").delete().eq("id", str(fd, "id")).eq("status", "pend");
  refresh();
}

async function computeRows(month: string, ids?: string[]) {
  const d = await hrMonth(month);
  return d.employees.filter((e) => (ids ? ids.includes(e.id) : e.active)).map((e) => {
    const s = summarize(e, monthDays(e, month, d.punches, d.att));
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return { employee_id: e.id, month, base: r2(s.base), allowance: r2(s.allow), ot_pay: r2(s.otPay), deductions: r2(s.deductions), net: r2(s.net) };
  });
}

export async function approvePayroll(fd: FormData) {
  const me = await guard("hr", "m");
  const { month } = monthRange(str(fd, "month"));
  const ids = fd.getAll("emp").map(String).filter(Boolean);
  const rows = (await computeRows(month, ids.length ? ids : undefined)).map((r) => ({ ...r, approved_by: me.name, approved_at: new Date().toISOString() }));
  const sb = await db();
  if (rows.length) await sb.from("kh_payroll").upsert(rows, { onConflict: "employee_id,month" });
  refresh();
  revalidatePath("/finance", "layout");
}

export async function unapprovePayroll(fd: FormData) {
  await guard("hr", "m");
  const sb = await db();
  await sb.from("kh_payroll").delete().eq("employee_id", str(fd, "unemp")).eq("month", str(fd, "month"));
  refresh();
  revalidatePath("/finance", "layout");
}

/** جرد الدوام: approve every active employee's pay for the month and post the total to the monthly expenses. */
export async function postPayrollToExpenses(fd: FormData) {
  const me = await guard("hr", "m");
  const { month } = monthRange(str(fd, "month"));
  const rows = (await computeRows(month)).map((r) => ({ ...r, approved_by: me.name, approved_at: new Date().toISOString() }));
  const sb = await db();
  if (rows.length) await sb.from("kh_payroll").upsert(rows, { onConflict: "employee_id,month" });
  const total = Math.round(rows.reduce((a, r) => a + r.net, 0) * 100) / 100;
  if (total > 0) await sb.rpc("kh_post_payroll", { p_month: month, p_total: total });
  refresh();
  revalidatePath("/finance", "layout");
}

/** قيمة أتعاب سنة معينة للموظف. */
export async function setGratuity(_p: FS, fd: FormData): Promise<FS> {
  await guard("hr", "e");
  const emp = str(fd, "employee_id"), n = Math.round(num(fd, "year_no")), amount = num(fd, "amount");
  if (!emp || !(n > 0) || !(amount >= 0)) return { error: "القيمة غير صحيحة" };
  const sb = await db();
  const { error } = await sb.from("kh_emp_gratuity").upsert({ employee_id: emp, year_no: n, due_date: str(fd, "due_date"), amount, note: orNull(str(fd, "note")) }, { onConflict: "employee_id,year_no" });
  if (error) return { error: "ما قدرت أحفظ" };
  refresh();
  return { ok: `انحفظت أتعاب السنة ${n}` };
}

/** سلفة أو دفعة من الأتعاب. */
export async function addAdvance(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("hr", "e");
  const amount = num(fd, "amount");
  if (!(amount > 0)) return { error: "اكتب المبلغ" };
  const sb = await db();
  const { error } = await sb.from("kh_emp_advances").insert({
    employee_id: str(fd, "employee_id"), kind: str(fd, "kind") === "gratuity" ? "gratuity" : "advance", amount,
    paid_on: str(fd, "paid_on") || undefined, note: orNull(str(fd, "note")), created_by: me.name,
  });
  if (error) return { error: "ما قدرت أسجّل" };
  refresh();
  return { ok: "انسجّلت" };
}

export async function deleteAdvance(fd: FormData) {
  await guard("hr", "m");
  const sb = await db();
  await sb.from("kh_emp_advances").delete().eq("id", str(fd, "id"));
  refresh();
}
