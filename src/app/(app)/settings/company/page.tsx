import { ActionForm, Submit } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { company } from "@/lib/data";
import { saveCompany, wipeOperational } from "../actions";

export default async function CompanySettings() {
  const me = await requireModule("settings");
  const co = await company();
  const ap = canAppr(me, "settings");
  return (
    <>
      <PageHead title="بيانات الشركة" sub="بتظهر على ترويسة الفواتير، سندات القبض، كشوف الحساب، قسائم الرواتب وجرد الدوام." />
      <div className="card" style={{ maxWidth: 820 }}>
        <ActionForm action={saveCompany}>
          <div className="frm">
            <label className="fld">اسم الشركة<input className="inp" name="name" defaultValue={co.name} disabled={!ap} /></label>
            <label className="fld">الهاتف<input className="inp" name="phone" defaultValue={co.phone} dir="ltr" disabled={!ap} /></label>
            <label className="fld">العنوان<input className="inp" name="address" defaultValue={co.address} disabled={!ap} /></label>
            <label className="fld">رقم المشتغل المرخّص<input className="inp" name="dealer_no" defaultValue={co.dealer_no} dir="ltr" disabled={!ap} /></label>
            <label className="fld">واتساب الشركة<input className="inp" name="whatsapp" defaultValue={co.whatsapp} dir="ltr" disabled={!ap} placeholder="972568228837" /></label>
          </div>
          {ap ? <Submit>حفظ</Submit> : null}
        </ActionForm>
      </div>
      {me.role === "gm" ? (
        <div className="card" style={{ maxWidth: 820, borderColor: "#e8c5c5" }}>
          <h2 style={{ color: "var(--er)" }}>تصفير البيانات قبل التشغيل الفعلي</h2>
          <p className="sub" style={{ margin: 0 }}>بيحذف كل الطلبيات والزبائن والدفعات والشيكات وطلبيات الدعم والمصروفات والمشتريات والنقلات والدوام والرواتب (البيانات التجريبية). الحسابات والصلاحيات والمخازن والموردين والمواد والموظفين بيضلّوا. لا يمكن التراجع.</p>
          <ActionForm action={wipeOperational}>
            <div className="fl"><input className="inp" name="confirm" placeholder="اكتب: تصفير" style={{ flex: 1 }} /><Submit className="btn dng">حذف البيانات التشغيلية</Submit></div>
          </ActionForm>
        </div>
      ) : null}
    </>
  );
}
