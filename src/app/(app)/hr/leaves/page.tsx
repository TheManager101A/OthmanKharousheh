import Link from "next/link";
import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Empty, PageHead, SubNav, Tag } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { dshow, dtshow, today } from "@/lib/format";
import { type Employee, type LeaveRow, leaveBalance } from "@/lib/hr";
import { LEAVE_TYPES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { cancelLeave, decideLeave, requestLeave } from "../actions";

const ST: Record<string, [string, string]> = { pend: ["بانتظار موافقة المدير", "wn"], ok: ["موافق عليها", "ok"], no: ["مرفوضة", "er"] };
const endDay = (l: LeaveRow) => { const d = new Date(l.from_day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + l.days - 1); return d.toISOString().slice(0, 10); };

export default async function Leaves({ searchParams }: { searchParams: Promise<{ v?: string; st?: string; emp?: string; sent?: string }> }) {
  const me = await requireModule("hr");
  const sp = await searchParams;
  const ed = canEdit(me, "hr");
  const v = sp.v === "new" && ed ? "new" : "list";
  const sb = await db();
  const t = today();
  const [{ data: e }, { data: l }] = await Promise.all([
    sb.from("kh_employees").select("*").order("name"),
    sb.from("kh_leaves").select("*").order("created_at", { ascending: false }).limit(1000),
  ]);
  const emps = (e ?? []) as Employee[], leaves = (l ?? []) as LeaveRow[];
  const nav = (
    <SubNav items={[
      { href: "/hr/leaves", label: "كل طلبات الإجازة", on: v === "list" },
      ...(ed ? [{ href: "/hr/leaves?v=new", label: "＋ تقديم طلب إجازة", on: v === "new", add: true }] : []),
    ]} />
  );
  if (v === "new") {
    return (
      <>
        <PageHead title="تقديم طلب إجازة" sub="الطلب بيروح للمدير للموافقة. أول ما ينوافق عليه، الأيام بتنعلّم «مجاز» بدوام الموظف وبتنخصم من رصيده." />
        {nav}
        <div className="grid g21">
          <div className="card">
            <ActionForm action={requestLeave}>
              <div className="frm">
                <label className="fld">الموظف<select className="sel" name="employee_id" required defaultValue={sp.emp ?? ""}><option value="">—</option>{emps.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                <label className="fld">نوع الإجازة<select className="sel" name="type">{LEAVE_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
                <label className="fld">من تاريخ<input className="inp" type="date" name="from_day" required defaultValue={t} /></label>
                <label className="fld">لتاريخ (آخر يوم)<input className="inp" type="date" name="to_day" required defaultValue={t} /></label>
                <label className="fld full">السبب / ملاحظة<input className="inp" name="reason" placeholder="مثال: تقرير طبي، ظرف عائلي" /></label>
              </div>
              <Submit>تقديم الطلب</Submit>
            </ActionForm>
          </div>
          <div className="card">
            <h2>أرصدة الإجازات {t.slice(0, 4)}</h2>
            <div className="tw"><table>
              <thead><tr><th>الموظف</th><th>سنوية ضايل</th><th>مرضية ضايل</th></tr></thead>
              <tbody>{emps.filter((x) => x.active).map((x) => { const b = leaveBalance(x, leaves); return <tr key={x.id}><td>{x.name}</td><td className="num">{b.leftAnnual} / {b.annual}</td><td className="num">{b.leftSick} / {b.sick}</td></tr>; })}</tbody>
            </table></div>
          </div>
        </div>
      </>
    );
  }
  const byId = new Map(emps.map((x) => [x.id, x]));
  const rows = leaves.filter((x) => (!sp.st || x.status === sp.st) && (!sp.emp || x.employee_id === sp.emp));
  const appr = canAppr(me, "hr");
  return (
    <>
      <PageHead title="طلبات الإجازة" />
      {nav}
      {sp.sent ? <div className="msg-ok" style={{ marginBottom: 12 }}>انقدّم الطلب وراح للمدير للموافقة ✓</div> : null}
      <div className="card">
        <form method="get" className="filters">
          <label className="fld">الحالة<select className="sel" name="st" defaultValue={sp.st ?? ""}><option value="">كل الطلبات</option>{Object.entries(ST).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="fld">الموظف<select className="sel" name="emp" defaultValue={sp.emp ?? ""}><option value="">كل الموظفين</option>{emps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <button className="btn">عرض</button>
        </form>
        {rows.length === 0 ? <Empty>ما في طلبات إجازة</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>الموظف</th><th>النوع</th><th>من</th><th>لـ</th><th>الأيام</th><th>السبب</th><th>قدّمه</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{rows.map((x) => {
              const emp = byId.get(x.employee_id);
              return (
                <tr key={x.id}>
                  <td>{emp ? <Link href={`/hr/attendance/${emp.id}?m=${x.from_day.slice(0, 7)}`} style={{ fontWeight: 700 }}>{emp.name}</Link> : "—"}</td>
                  <td>{x.type}</td><td className="num">{dshow(x.from_day)}</td><td className="num">{dshow(endDay(x))}</td><td className="num">{x.days}</td>
                  <td className="sub" style={{ textAlign: "start" }}>{x.reason ?? ""}</td>
                  <td className="sub">{x.requested_by ?? "—"}<div>{dtshow(x.created_at)}</div></td>
                  <td><Tag tone={ST[x.status]?.[1] ?? "mu"}>{ST[x.status]?.[0] ?? x.status}</Tag>{x.decided_by ? <div className="sub">{x.decided_by}</div> : null}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {x.status === "pend" && appr ? <span className="acts">
                      <form action={decideLeave}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="ok" value="1" /><button className="btn sm pri">موافقة</button></form>
                      <form action={decideLeave}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="ok" value="0" /><button className="btn sm dng">رفض</button></form>
                    </span> : null}
                    {x.status === "pend" && ed && !appr ? <form action={cancelLeave}><input type="hidden" name="id" value={x.id} /><ConfirmButton message="إلغاء الطلب؟">إلغاء</ConfirmButton></form> : null}
                  </td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
