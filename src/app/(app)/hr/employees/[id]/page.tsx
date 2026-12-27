import Link from "next/link";
import { notFound } from "next/navigation";
import { EmployeeForm } from "@/components/employee-form";
import { GratuityPanel } from "@/components/gratuity-panel";
import { InfoList, Money, PageHead, Tag } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { type AdvRow, DEPARTMENTS, EMP_TYPES, type Employee, type GratRow, gratuityOf, type LeaveRow, leaveBalance, probationEnd, tenure, WEEKDAYS } from "@/lib/hr";
import { ROLES, roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { toggleEmployee } from "../../actions";

export default async function EmployeeView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; edit?: string; saved?: string }> }) {
  const me = await requireModule("hr");
  const { id } = await params;
  const sp = await searchParams;
  const sb = await db();
  const t = today();
  const [{ data: all }, { data: lv }, { data: gr }, { data: ad }] = await Promise.all([
    sb.from("kh_employees").select("*").order("name"),
    sb.from("kh_leaves").select("*").eq("employee_id", id).gte("from_day", `${t.slice(0, 4)}-01-01`),
    sb.from("kh_emp_gratuity").select("*").eq("employee_id", id).order("year_no"),
    sb.from("kh_emp_advances").select("*").eq("employee_id", id).order("paid_on", { ascending: false }),
  ]);
  const emps = (all ?? []) as Employee[];
  const e = emps.find((x) => x.id === id);
  if (!e) notFound();
  const staff = e.staff_id ? (await sb.from("kh_staff").select("email, role, active").eq("id", e.staff_id).maybeSingle()).data : null;
  const mgr = emps.find((x) => x.id === e.manager_id);
  const team = emps.filter((x) => x.manager_id === e.id && x.active);
  const pe = probationEnd(e);
  const bal = leaveBalance(e, (lv ?? []) as LeaveRow[]);
  const ed = canEdit(me, "hr");
  const editing = ed && sp.edit === "1";
  const EditBtn = ({ to }: { to: string }) => (ed && !editing ? <Link href={`/hr/employees/${e.id}?edit=1#${to}`} className="btn sm">✎ تعديل</Link> : null);
  return (
    <>
      <PageHead title={e.name} sub={`${e.job ?? ""}${e.dept ? ` — ${e.dept}` : ""}`}>
        <div className="fl">
          <Link href="/hr" className="btn">→ كل الموظفين</Link>
          {ed && !editing ? <Link href={`/hr/employees/${e.id}?edit=1`} className="btn gold">✎ تعديل البيانات</Link> : null}
          <Link href={`/hr/attendance/${e.id}`} className="btn">🕘 دوامه وراتبه هالشهر</Link>
          {ed ? <form action={toggleEmployee}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="active" value={String(!e.active)} /><button className={`btn ${e.active ? "dng" : ""}`}>{e.active ? "إيقاف / ترك العمل" : "إرجاعه على رأس عمله"}</button></form> : null}
        </div>
      </PageHead>
      {sp.created ? <div className="msg-ok" style={{ marginBottom: 12 }}>انضاف الموظف ✓</div> : null}
      {sp.saved ? <div className="msg-ok" style={{ marginBottom: 12 }}>انحفظت التعديلات ✓</div> : null}
      {editing ? (
        <div className="card emp-edit">
          <div className="hd"><h2>✎ تعديل بيانات الموظف</h2><Link href={`/hr/employees/${e.id}`} className="btn sm">✕ إلغاء</Link></div>
          <EmployeeForm init={e as unknown as Record<string, unknown> & { id: string }} managers={emps.filter((x) => x.active).map((x) => ({ id: x.id, name: x.name }))}
            depts={[...new Set([...DEPARTMENTS, ...emps.map((x) => x.dept).filter(Boolean) as string[]])]} types={EMP_TYPES} roles={ROLES} canGrant={canAppr(me, "settings")} todayStr={t}
            cancelHref={`/hr/employees/${e.id}`} />
        </div>
      ) : <>
      <div className="card">
        <div className="hd"><h2>معلومات الموظف</h2><EditBtn to="sec-personal" /></div>
        <InfoList rows={[
          ["الاسم الرباعي", e.name], ["رقم الهوية", <span key="n" className="num">{e.national_id ?? "—"}</span>], ["تاريخ الميلاد", dshow(e.birth_date)],
          ["الجوال", <span key="p" className="num">{e.phone ?? "—"}</span>], ["رقم للطوارئ", <span key="ep" className="num">{e.emergency_phone ?? "—"}</span>], ["العنوان", e.address],
          ["المسمى الوظيفي", e.job], ["القسم", e.dept], ["تابع لـ", mgr ? <Link key="m" href={`/hr/employees/${mgr.id}`}>{mgr.name}</Link> : "المدير العام"],
          ["نوع التوظيف", EMP_TYPES[e.employment_type] ?? e.employment_type], ["تاريخ المباشرة", dshow(e.hire_date)], ["صرله بالشركة", tenure(e.hire_date)],
          ["الفترة التجريبية", e.probation ? (pe && pe >= t ? <Tag key="pr" tone="wn">{e.probation_months} أشهر — بتخلص {dshow(pe)}</Tag> : <Tag key="pr" tone="ok">خلصت {dshow(pe)}</Tag>) : "بدون"],
          ["الحالة", e.active ? <Tag key="s" tone="ok">على رأس عمله</Tag> : <Tag key="s" tone="mu">موقوف</Tag>],
        ]} />
      </div>
      <div className="grid g2">
        <div className="card">
          <div className="hd"><h2>الراتب والدوام</h2><EditBtn to="sec-salary" /></div>
          <InfoList rows={[
            ["الراتب الأساسي", <Money key="b" v={e.base_salary} />], ["البدلات", <Money key="a" v={e.allowance} />], ["المجموع الشهري", <Money key="t" v={Number(e.base_salary) + Number(e.allowance)} />],
            ["الدوام", <span key="w" className="num">{String(e.work_start).slice(0, 5)} — {String(e.work_end).slice(0, 5)}</span>], ["ساعات اليوم", `${e.daily_hours} ساعات`],
            ["أيام العمل بالشهر", `${e.work_days} يوم`], ["العطلة الأسبوعية", WEEKDAYS[e.weekly_off]], ["سماحية التأخير", `${e.late_grace} دقيقة`],
          ]} />
        </div>
        <div className="card">
          <div className="hd"><h2>الإجازات ({t.slice(0, 4)}) والبصمة والنظام</h2><EditBtn to="sec-finger" /></div>
          <InfoList rows={[
            ["الإجازة السنوية", `أخذ ${bal.usedAnnual} من ${bal.annual} — ضايل ${bal.leftAnnual} يوم`],
            ["الإجازة المرضية", `أخذ ${bal.usedSick} من ${bal.sick} — ضايل ${bal.leftSick} يوم`],
            ["رقم جهاز البصمة", e.fingerprint_id ? <span key="f" className="num">{e.fingerprint_id}</span> : <Tag key="f" tone="er">مش مربوط بالجهاز</Tag>],
            ["حساب على النظام", staff ? <span key="s">{staff.email} — {roleLabel(staff.role)}{staff.active ? "" : " (موقوف)"}</span> : "ما إله حساب"],
            ["موظفين تابعين إله", team.length ? team.map((x) => x.name).join("، ") : "—"],
            ["ملاحظات", e.notes],
          ]} />
        </div>
      </div>
      </>}
      <GratuityPanel empId={e.id} g={gratuityOf(e, (gr ?? []) as GratRow[], (ad ?? []) as AdvRow[])} adv={(ad ?? []) as AdvRow[]} ed={ed} appr={canAppr(me, "hr")} todayStr={t} />
    </>
  );
}
