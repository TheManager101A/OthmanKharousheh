"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth";
import { computePay } from "@/lib/payroll";
import { monthRange } from "@/lib/finance";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(str(fd, k) || 0);
const orNull = (v: string) => (v === "" ? null : v);

export async function saveEmployee(_p: FS, fd: FormData): Promise<FS> {
  await guard("hr", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الموظف" };
  const row = { name: str(fd, "name"), job: orNull(str(fd, "job")), dept: orNull(str(fd, "dept")), phone: orNull(str(fd, "phone")), base_salary: num(fd, "base_salary"), allowance: num(fd, "allowance") };
  const sb = await db();
  const id = str(fd, "id");
  const { error } = id ? await sb.from("kh_employees").update(row).eq("id", id) : await sb.from("kh_employees").insert(row);
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/hr", "layout");
  return { ok: id ? "تم حفظ التعديل" : "أُضيف الموظف" };
}

export async function toggleEmployee(fd: FormData) {
  await guard("hr", "e");
  const sb = await db();
  await sb.from("kh_employees").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  revalidatePath("/hr", "layout");
}

export async function saveAttendance(_p: FS, fd: FormData): Promise<FS> {
  await guard("hr", "e");
  const emp = str(fd, "employee_id"), day = str(fd, "day"), status = str(fd, "status");
  if (!emp || !day) return { error: "اختر الموظف والتاريخ" };
  const sb = await db();
  if (status === "p") {
    await sb.from("kh_attendance").delete().eq("employee_id", emp).eq("day", day);
  } else {
    if (!["l", "a", "o", "v"].includes(status)) return { error: "حالة غير صحيحة" };
    const { error } = await sb.from("kh_attendance").upsert({ employee_id: emp, day, status, value: num(fd, "value"), note: orNull(str(fd, "note")) }, { onConflict: "employee_id,day" });
    if (error) return { error: "ما قدرت أحفظ" };
  }
  revalidatePath("/hr", "layout");
  return { ok: "تم تسجيل الدوام" };
}

export async function approvePayroll(fd: FormData) {
  const me = await guard("hr", "m");
  const { month, from, to } = monthRange(str(fd, "month"));
  const sb = await db();
  const ids = fd.getAll("emp").map(String);
  const [{ data: emps }, { data: att }] = await Promise.all([
    sb.from("kh_employees").select("*").in("id", ids),
    sb.from("kh_attendance").select("employee_id, day, status, value").gte("day", from).lte("day", to),
  ]);
  const rows = (emps ?? []).map((e) => {
    const p = computePay(e, att ?? []);
    return { employee_id: e.id, month, base: p.base, allowance: p.allow, ot_pay: Math.round(p.otPay * 100) / 100, deductions: Math.round(p.deductions * 100) / 100, net: Math.round(p.net * 100) / 100, approved_by: me.name };
  });
  if (rows.length) await sb.from("kh_payroll").upsert(rows, { onConflict: "employee_id,month" });
  revalidatePath("/hr", "layout");
  revalidatePath("/finance", "layout");
}

export async function unapprovePayroll(fd: FormData) {
  await guard("hr", "m");
  const sb = await db();
  await sb.from("kh_payroll").delete().eq("employee_id", str(fd, "unemp")).eq("month", str(fd, "month"));
  revalidatePath("/hr", "layout");
  revalidatePath("/finance", "layout");
}

export async function requestLeave(_p: FS, fd: FormData): Promise<FS> {
  const me = await guard("hr", "e");
  const emp = str(fd, "employee_id"), from = str(fd, "from_day"), days = Math.round(num(fd, "days"));
  if (!emp || !from || !(days > 0)) return { error: "اختر الموظف والتاريخ وعدد الأيام" };
  const sb = await db();
  const { data: l, error } = await sb.from("kh_leaves").insert({ employee_id: emp, from_day: from, days, type: str(fd, "type") || "سنوية" }).select("id").single();
  if (error || !l) return { error: "ما قدرت أسجّل الطلب" };
  const { data: e } = await sb.from("kh_employees").select("name").eq("id", emp).maybeSingle();
  await sb.from("kh_decisions").insert({ kind: "leave", title: `طلب إجازة ${str(fd, "type") || "سنوية"} — ${e?.name ?? ""} (${days} أيام من ${from})`, requested_by: me.name, leave_id: l.id });
  revalidatePath("/hr", "layout");
  revalidatePath("/dash");
  return { ok: "سُجّل طلب الإجازة وأُرسل للاعتماد" };
}

export async function decideLeave(fd: FormData) {
  await guard("hr", "m");
  const sb = await db();
  await sb.rpc("kh_decide_leave", { p_leave: str(fd, "id"), p_ok: str(fd, "ok") === "1" });
  revalidatePath("/hr", "layout");
  revalidatePath("/dash");
}
