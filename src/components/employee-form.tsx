"use client";

import { useState } from "react";
import { saveEmployee } from "@/app/(app)/hr/actions";
import { ActionForm, Submit } from "@/components/forms";

type E = Record<string, unknown> & { id?: string };
const v = (e: E | undefined, k: string, d: string | number = "") => (e?.[k] ?? d) as string | number;
const WD = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** Full employee record: identity, job, contract, probation, work hours, leave entitlement, fingerprint and optional system login. */
export function EmployeeForm({ init, managers, depts, types, roles, canGrant, todayStr, cancelHref }: {
  cancelHref?: string; init?: E; managers: { id: string; name: string }[]; depts: string[]; types: Record<string, string>; roles: { key: string; label: string }[]; canGrant: boolean; todayStr: string;
}) {
  const [prob, setProb] = useState(Boolean(init?.probation));
  const [access, setAccess] = useState(false);
  const hasLogin = Boolean(init?.staff_id);
  return (
    <ActionForm action={saveEmployee}>
      {init?.id ? <input type="hidden" name="id" value={init.id} /> : null}

      <h3 className="fh" id="sec-personal">البيانات الشخصية</h3>
      <div className="frm">
        <label className="fld full">الاسم الرباعي<input className="inp" name="name" required pattern="\s*\S+(\s+\S+)+\s*" title="اكتب الاسم كامل (الاسم الرباعي): الاسم الأول، الأب، الجد، العائلة" defaultValue={v(init, "name")} placeholder="الاسم الأول، الأب، الجد، العائلة" /></label>
        <label className="fld">رقم الهوية<input className="inp" name="national_id" dir="ltr" inputMode="numeric" pattern="\d{9}" title="رقم الهوية لازم يكون 9 أرقام" placeholder="9 أرقام" defaultValue={v(init, "national_id")} /></label>
        <label className="fld">تاريخ الميلاد<input className="inp" type="date" name="birth_date" defaultValue={v(init, "birth_date")} /></label>
        <label className="fld">رقم الجوال<input className="inp" name="phone" type="tel" dir="ltr" pattern="\+?[\d\s\-]{9,15}" title="رقم الجوال غير صحيح، مثال: 0599123456" placeholder="0599123456" defaultValue={v(init, "phone")} /></label>
        <label className="fld">رقم للطوارئ<input className="inp" name="emergency_phone" type="tel" dir="ltr" pattern="\+?[\d\s\-]{9,15}" title="رقم الطوارئ غير صحيح، مثال: 0599123456" defaultValue={v(init, "emergency_phone")} /></label>
        <label className="fld">الإيميل<input className="inp" type="email" name="email" dir="ltr" defaultValue={v(init, "email")} /></label>
        <label className="fld">العنوان<input className="inp" name="address" defaultValue={v(init, "address")} /></label>
      </div>

      <h3 className="fh" id="sec-job">الوظيفة</h3>
      <div className="frm">
        <label className="fld">المسمى الوظيفي (شو شغله بالضبط)<input className="inp" name="job" required defaultValue={v(init, "job")} placeholder="مثال: نجار تجميع، خياط، سائق" /></label>
        <label className="fld">القسم<input className="inp" name="dept" list="depts" defaultValue={v(init, "dept")} /><datalist id="depts">{depts.map((d) => <option key={d} value={d} />)}</datalist></label>
        <label className="fld">تابع لمين (المسؤول المباشر)<select className="sel" name="manager_id" defaultValue={String(v(init, "manager_id"))}><option value="">— المدير العام —</option>{managers.filter((m) => m.id !== init?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="fld">نوع التوظيف<select className="sel" name="employment_type" defaultValue={String(v(init, "employment_type", "full"))}>{Object.entries(types).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="fld">تاريخ المباشرة بالشركة<input className="inp" type="date" name="hire_date" required defaultValue={String(v(init, "hire_date", todayStr))} /></label>
        <label className="fld chk" style={{ alignSelf: "end" }}><span><input type="checkbox" name="probation" checked={prob} onChange={(e) => setProb(e.target.checked)} /> بيبلش فترة تجريبية</span></label>
        {prob ? <label className="fld">مدة الفترة التجريبية (أشهر)<input className="inp" type="number" name="probation_months" min="1" max="12" defaultValue={v(init, "probation_months", 3)} /></label> : null}
      </div>

      <h3 className="fh" id="sec-salary">الراتب والدوام</h3>
      <div className="frm">
        <label className="fld">الراتب الأساسي الشهري ₪<input className="inp" type="number" name="base_salary" min="0" step="any" required defaultValue={v(init, "base_salary")} /></label>
        <label className="fld">بدلات شهرية ₪<input className="inp" type="number" name="allowance" min="0" step="any" defaultValue={v(init, "allowance", 0)} /></label>
        <label className="fld">بداية الدوام<input className="inp" type="time" name="work_start" defaultValue={String(v(init, "work_start", "08:00")).slice(0, 5)} /></label>
        <label className="fld">نهاية الدوام<input className="inp" type="time" name="work_end" defaultValue={String(v(init, "work_end", "17:00")).slice(0, 5)} /></label>
        <label className="fld">ساعات الدوام باليوم<input className="inp" type="number" name="daily_hours" min="1" max="16" step="0.5" defaultValue={v(init, "daily_hours", 9)} /></label>
        <label className="fld">أيام العمل بالشهر<input className="inp" type="number" name="work_days" min="1" max="31" defaultValue={v(init, "work_days", 26)} /></label>
        <label className="fld">يوم العطلة الأسبوعية<select className="sel" name="weekly_off" defaultValue={String(v(init, "weekly_off", 5))}>{WD.map((d, i) => <option key={i} value={i}>{d}</option>)}</select></label>
        <label className="fld">سماحية التأخير (دقائق)<input className="inp" type="number" name="late_grace" min="0" max="120" defaultValue={v(init, "late_grace", 10)} /></label>
        <label className="fld">رصيد الإجازة السنوية (أيام/سنة)<input className="inp" type="number" name="annual_leave" min="0" step="0.5" defaultValue={v(init, "annual_leave", 14)} /></label>
        <label className="fld">رصيد الإجازة المرضية (أيام/سنة)<input className="inp" type="number" name="sick_leave" min="0" step="0.5" defaultValue={v(init, "sick_leave", 14)} /></label>
      </div>

      <h3 className="fh" id="sec-finger">جهاز البصمة</h3>
      <div className="frm">
        <label className="fld">رقم الموظف على جهاز البصمة<input className="inp" name="fingerprint_id" dir="ltr" defaultValue={v(init, "fingerprint_id")} placeholder="نفس الرقم المسجّل بالجهاز" /></label>
        <label className="fld full">ملاحظات<input className="inp" name="notes" defaultValue={v(init, "notes")} /></label>
      </div>

      <h3 className="fh">الدخول على النظام</h3>
      {hasLogin ? <div className="sub" style={{ textAlign: "start" }}>الموظف إله حساب دخول على النظام. الصلاحيات والدور بتتعدّل من الإعدادات ← الحسابات.</div> : (
        <>
          <label className="fld chk"><span><input type="checkbox" name="access" checked={access} disabled={!canGrant} onChange={(e) => setAccess(e.target.checked)} /> إعطاء الموظف صلاحية دخول على النظام</span></label>
          {!canGrant ? <div className="sub" style={{ textAlign: "start" }}>إعطاء صلاحية الدخول بس للمدير العام.</div> : null}
          {access ? (
            <div className="frm">
              <label className="fld">إيميل الدخول<input className="inp" type="email" name="login_email" dir="ltr" required placeholder="name@kharousheh.ps" /></label>
              <label className="fld">الدور بالنظام<select className="sel" name="role">{roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
              <label className="fld">كلمة مرور مؤقتة<input className="inp" name="password" minLength={8} required  dir="ltr" autoComplete="new-password" /></label>
              <div className="sub" style={{ textAlign: "start", alignSelf: "end" }}>الموظف بيغيّرها أول ما يدخل.</div>
            </div>
          ) : null}
        </>
      )}
      <div className="acts"><Submit className="btn gold">{init?.id ? "✓ حفظ التعديلات" : "إضافة الموظف"}</Submit>{cancelHref ? <a href={cancelHref} className="btn">إلغاء</a> : null}</div>
    </ActionForm>
  );
}
