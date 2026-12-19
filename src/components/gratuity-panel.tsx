import { ActionForm, ConfirmButton, Submit } from "@/components/forms";
import { Money, Tag } from "@/components/ui";
import { addAdvance, deleteAdvance, setGratuity } from "@/app/(app)/hr/actions";
import { dshow } from "@/lib/format";
import type { AdvRow, gratuityOf } from "@/lib/hr";

/** الأتعاب السنوية والسلف لموظف واحد. */
export function GratuityPanel({ empId, g, adv, ed, appr, todayStr }: { empId: string; g: ReturnType<typeof gratuityOf>; adv: AdvRow[]; ed: boolean; appr: boolean; todayStr: string }) {
  return (
    <div className="card">
      <div className="hd"><h2>الأتعاب السنوية والسلف</h2>{g.next ? <span className="sub">الأتعاب الجاية: السنة {g.next.n} بتاريخ <b className="num">{dshow(g.next.due)}</b>{g.next.amount ? <> بقيمة <b><Money v={g.next.amount} /></b></> : null}</span> : null}</div>
      <div className="grat-sum">
        <div><span>صرله بالشركة</span><b>{g.done} {g.done === 1 ? "سنة" : g.done === 2 ? "سنتين" : "سنوات"}</b></div>
        <div><span>الأتعاب المستحقة لليوم</span><b><Money v={g.earned} /></b></div>
        <div><span>أخذ من أتعابه</span><b><Money v={g.drawn} /></b></div>
        <div><span>سلف</span><b><Money v={g.advances} /></b></div>
        <div className="hl"><span>الرصيد (مستحقات نهاية الخدمة)</span><b><Money v={g.balance} className={g.balance < 0 ? "late" : ""} /></b></div>
      </div>
      {g.years.length === 0 ? <span className="sub">حدد تاريخ المباشرة بملف الموظف عشان تنحسب السنين.</span> : (
        <div className="tw"><table>
          <thead><tr><th>السنة</th><th>موعد الأتعاب</th><th>الحالة</th><th>القيمة</th></tr></thead>
          <tbody>{g.years.map((y) => (
            <tr key={y.n}>
              <td><b>السنة {y.n}</b></td><td className="num">{dshow(y.due)}</td>
              <td>{y.reached ? <Tag tone="ok">مستحقة</Tag> : <Tag tone="wn">قادمة</Tag>}</td>
              <td>{ed ? (
                <ActionForm action={setGratuity}>
                  <input type="hidden" name="employee_id" value={empId} /><input type="hidden" name="year_no" value={y.n} /><input type="hidden" name="due_date" value={y.due} />
                  <div className="fl" style={{ flexWrap: "nowrap" }}><input className="inp num" type="number" min="0" step="any" name="amount" defaultValue={y.set ? y.amount : ""} placeholder="₪" style={{ width: 120, height: 32 }} /><Submit className="btn sm">حفظ</Submit></div>
                </ActionForm>
              ) : <Money v={y.amount} />}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <h3 className="fh">السلف والدفعات من الأتعاب</h3>
      {adv.length ? (
        <div className="tw"><table>
          <thead><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>ملاحظة</th><th>سجّلها</th>{appr ? <th></th> : null}</tr></thead>
          <tbody>{adv.map((a) => (
            <tr key={a.id}><td className="num">{dshow(a.paid_on)}</td><td>{a.kind === "advance" ? <Tag tone="wn">سلفة</Tag> : <Tag tone="in">من الأتعاب</Tag>}</td><td><Money v={a.amount} /></td><td className="sub">{a.note ?? ""}</td><td className="sub">{a.created_by ?? ""}</td>
              {appr ? <td><form action={deleteAdvance}><input type="hidden" name="id" value={a.id} /><ConfirmButton message="حذف هالحركة؟">حذف</ConfirmButton></form></td> : null}</tr>
          ))}</tbody>
        </table></div>
      ) : <span className="sub" style={{ textAlign: "start" }}>ما في سلف ولا دفعات.</span>}
      {ed ? (
        <ActionForm action={addAdvance} resetOnOk>
          <input type="hidden" name="employee_id" value={empId} />
          <div className="frm">
            <label className="fld">النوع<select className="sel" name="kind"><option value="advance">سلفة</option><option value="gratuity">جزء من أتعابه</option></select></label>
            <label className="fld">المبلغ ₪<input className="inp" type="number" min="0.01" step="any" name="amount" required /></label>
            <label className="fld">التاريخ<input className="inp" type="date" name="paid_on" defaultValue={todayStr} /></label>
            <label className="fld">ملاحظة<input className="inp" name="note" /></label>
          </div>
          <Submit className="btn">＋ تسجيل</Submit>
        </ActionForm>
      ) : null}
    </div>
  );
}
