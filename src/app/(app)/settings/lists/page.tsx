import { ActionForm, Submit } from "@/components/forms";
import { Opts, PageHead, Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { lookups, staffDirectory } from "@/lib/data";
import { WORKSHOP_KINDS } from "@/lib/meta";
import { saveWarehouse, saveWorkshop, toggleWarehouse, toggleWorkshop } from "../actions";

export default async function Lists() {
  const me = await requireModule("settings");
  const ap = canAppr(me, "settings");
  const [lk, staff] = await Promise.all([lookups(), staffDirectory()]);
  return (
    <>
      <PageHead title="الورش والمخازن" sub="الورش هي جهات التنفيذ اللي بتنوزّع عليها الطلبيات (مثل مهدي وأبو ناصر في الإكسل)." />
      <div className="grid g2">
        <div className="card">
          <h2>الورش</h2>
          {lk.workshops.map((w) => (
            <div key={w.id} className="rowb" style={{ opacity: w.active ? 1 : 0.5, borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
              <span><b>{w.name}</b> <Tag tone="pu">{WORKSHOP_KINDS[w.kind]}</Tag> <span className="sub num">{w.phone ?? ""}</span></span>
              {ap ? <form action={toggleWorkshop}><input type="hidden" name="id" value={w.id} /><input type="hidden" name="active" value={String(!w.active)} /><button className="btn sm">{w.active ? "إيقاف" : "تفعيل"}</button></form> : null}
            </div>
          ))}
          {ap ? (
            <ActionForm action={saveWorkshop} resetOnOk>
              <div className="frm">
                <label className="fld">اسم الورشة<input className="inp" name="name" required /></label>
                <label className="fld">النوع<select className="sel" name="kind"><Opts list={Object.entries(WORKSHOP_KINDS)} /></select></label>
                <label className="fld">الهاتف<input className="inp" name="phone" dir="ltr" /></label>
              </div>
              <Submit>إضافة ورشة</Submit>
            </ActionForm>
          ) : null}
        </div>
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
