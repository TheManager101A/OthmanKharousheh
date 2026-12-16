import { ActionForm, Submit } from "@/components/forms";
import { Empty, PageHead, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { addVehicle, toggleVehicle } from "../actions";

export default async function Vehicles() {
  const me = await requireModule("deliv");
  const ed = canEdit(me, "deliv");
  const sb = await db();
  const [{ data: v }, { data: road }] = await Promise.all([
    sb.from("kh_vehicles").select("*").order("name"),
    sb.from("kh_trips").select("vehicle_id").eq("status", "road"),
  ]);
  const onRoad = new Set((road ?? []).map((x) => x.vehicle_id));
  return (
    <>
      <PageHead title="المركبات" />
      <div className="grid g3">
        {(v ?? []).length === 0 ? <Empty>لا مركبات</Empty> : (v ?? []).map((x) => (
          <div key={x.id} className="card" style={{ opacity: x.active ? 1 : 0.5 }}>
            <div className="hd"><h2>{x.name}</h2>{onRoad.has(x.id) ? <Tag tone="in">على الطريق</Tag> : <Tag tone="ok">متاحة</Tag>}</div>
            <span className="sub">السائق: {x.driver ?? "—"} · <span className="num">{x.plate ?? ""}</span></span>
            {ed ? <form action={toggleVehicle}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="active" value={String(!x.active)} /><button className="btn sm">{x.active ? "إيقاف" : "تفعيل"}</button></form> : null}
          </div>
        ))}
      </div>
      {ed ? (
        <div className="card" style={{ maxWidth: 700 }}><h2>مركبة جديدة</h2>
          <ActionForm action={addVehicle} resetOnOk>
            <div className="frm">
              <label className="fld">الاسم<input className="inp" name="name" required /></label>
              <label className="fld">رقم اللوحة<input className="inp" name="plate" dir="ltr" /></label>
              <label className="fld">السائق<input className="inp" name="driver" /></label>
            </div>
            <Submit>إضافة</Submit>
          </ActionForm>
        </div>
      ) : null}
    </>
  );
}
