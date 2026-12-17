import Link from "next/link";
import { EmployeeForm } from "@/components/employee-form";
import { Empty, Money, PageHead, SubNav, Tag } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { DEPARTMENTS, EMP_TYPES, type Employee, probationEnd, tenure } from "@/lib/hr";
import { ROLES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";

export default async function Employees({ searchParams }: { searchParams: Promise<{ v?: string; q?: string; dept?: string; st?: string }> }) {
  const me = await requireModule("hr");
  const sp = await searchParams;
  const ed = canEdit(me, "hr");
  const v = sp.v === "new" && ed ? "new" : "list";
  const sb = await db();
  const { data } = await sb.from("kh_employees").select("*").order("name");
  const all = (data ?? []) as Employee[];
  const nav = (
    <SubNav items={[
      { href: "/hr", label: "عرض جميع الموظفين", on: v === "list" },
      ...(ed ? [{ href: "/hr?v=new", label: "＋ إضافة موظف جديد", on: v === "new", add: true }] : []),
    ]} />
  );
  if (v === "new") {
    return (
      <>
        <PageHead title="إضافة موظف جديد" sub="عبّي كل بيانات الموظف. رقم البصمة لازم يكون نفس رقمه على جهاز البصمة عشان ينحسب دوامه لحاله." />
        {nav}
        <div className="card" style={{ maxWidth: 1000 }}>
          <EmployeeForm managers={all.filter((e) => e.active).map((e) => ({ id: e.id, name: e.name }))} depts={[...new Set([...DEPARTMENTS, ...all.map((e) => e.dept).filter(Boolean) as string[]])]}
            types={EMP_TYPES} roles={ROLES} canGrant={canAppr(me, "settings")} todayStr={today()} />
        </div>
      </>
    );
  }
  const q = (sp.q ?? "").trim();
  const st = sp.st === "inactive" ? "inactive" : sp.st === "all" ? "all" : "active";
  const rows = all.filter((e) => (st === "all" || (st === "active" ? e.active : !e.active)) && (!sp.dept || e.dept === sp.dept)
    && (!q || `${e.name} ${e.job ?? ""} ${e.national_id ?? ""} ${e.phone ?? ""}`.includes(q)));
  const byId = new Map(all.map((e) => [e.id, e.name]));
  const depts = [...new Set(all.map((e) => e.dept).filter(Boolean) as string[])].sort();
  const t = today();
  return (
    <>
      <PageHead title="الموظفون" />
      {nav}
      <div className="card">
        <form method="get" className="filters">
          <label className="fld" style={{ flex: 1, minWidth: 220 }}>بحث<input className="inp" name="q" defaultValue={q} placeholder="الاسم، الوظيفة، رقم الهوية أو الجوال" /></label>
          <label className="fld">القسم<select className="sel" name="dept" defaultValue={sp.dept ?? ""}><option value="">كل الأقسام</option>{depts.map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
          <label className="fld">الحالة<select className="sel" name="st" defaultValue={st}><option value="active">على رأس عمله</option><option value="inactive">موقوف / ترك العمل</option><option value="all">الكل</option></select></label>
          <button className="btn">عرض</button>
        </form>
        {rows.length === 0 ? <Empty>{all.length ? "ما في موظفين بهالفلتر" : "ما في موظفين لسا — ضيف أول موظف من «إضافة موظف جديد»"}</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>الوظيفة</th><th>القسم</th><th>تابع لـ</th><th>بالشركة من</th><th>المدة</th><th>الراتب</th><th>البصمة</th><th>النظام</th><th></th></tr></thead>
            <tbody>{rows.map((e) => {
              const pe = probationEnd(e);
              return (
                <tr key={e.id} className="clk" style={{ opacity: e.active ? 1 : 0.55 }}>
                  <td><Link href={`/hr/employees/${e.id}`} style={{ fontWeight: 700 }}>{e.name}</Link>{pe && pe >= t ? <> <Tag tone="wn">تجريبي لـ {dshow(pe)}</Tag></> : null}</td>
                  <td>{e.job ?? "—"}</td><td>{e.dept ?? "—"}</td><td>{e.manager_id ? byId.get(e.manager_id) ?? "—" : "المدير العام"}</td>
                  <td className="num">{dshow(e.hire_date)}</td><td>{tenure(e.hire_date)}</td>
                  <td><Money v={Number(e.base_salary) + Number(e.allowance)} /></td>
                  <td className="num">{e.fingerprint_id ?? <Tag tone="er">مش مربوط</Tag>}</td>
                  <td>{e.staff_id ? <Tag tone="ok">إله حساب</Tag> : <Tag tone="mu">لا</Tag>}</td>
                  <td><Link href={`/hr/employees/${e.id}`} className="btn sm">التفاصيل</Link></td>
                </tr>
              );
            })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={6}>المجموع ({rows.length} موظف)</td><td><Money v={rows.reduce((a, e) => a + Number(e.base_salary) + Number(e.allowance), 0)} /></td><td colSpan={3}></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}
