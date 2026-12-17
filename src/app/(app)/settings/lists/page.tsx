import { ActionForm, Submit } from "@/components/forms";
import { Opts, PageHead } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { lookups, staffDirectory } from "@/lib/data";
import { saveWarehouse, toggleWarehouse } from "../actions";

export default async function Lists() {
  const me = await requireModule("settings");
  const ap = canAppr(me, "settings");
  const [lk, staff] = await Promise.all([lookups(), staffDirectory()]);
  return (
    <>
      <PageHead title="المخازن" sub="أماكن تخزين المواد الخام والبضاعة (المنجرة ومخزن الداخل) ومسؤول كل مخزن. بتظهر بالمواد الخام وحركاتها." />
      <div className="grid g2" style={{ maxWidth: 820 }}>
        <div className="card">
          <h2>المخازن</h2>
          {lk.warehouses.map((w) => (
            <div key={w.id} className="rowb" style={{ opacity: w.active ? 1 : 0.5, borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
              <span><b>{w.name}</b> <span className="sub">{w.location ?? ""} · المسؤول: {staff.find((s) => s.id === w.keeper_id)?.full_name ?? "—"}</span></span>
              {ap ? <form action={toggleWarehouse}><input type="hidden" name="id" value={w.id} /><input type="hidden" name="active" value={String(!w.active)} /><button className="btn sm">{w.active ? "إيقاف" : "تفعيل"}</button></form> : null}
            </div>
          ))}
          {ap ? (
            <ActionForm action={saveWarehouse} resetOnOk>
              <div className="frm">
                <label className="fld">اسم المخزن<input className="inp" name="name" required /></label>
                <label className="fld">الموقع<input className="inp" name="location" /></label>
                <label className="fld">المسؤول<select className="sel" name="keeper_id"><Opts empty="—" list={staff.map((s) => [s.id, s.full_name])} /></select></label>
              </div>
              <Submit>إضافة مخزن</Submit>
            </ActionForm>
          ) : null}
        </div>
      </div>
    </>
  );
}
