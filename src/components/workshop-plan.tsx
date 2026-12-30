import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { HoverCard } from "@/components/hover-card";
import { Tag } from "@/components/ui";
import { savePlanCapacity } from "@/app/(app)/production/actions";
import { addDays, dshow, ono, today } from "@/lib/format";
import { richText } from "@/lib/rich";
import { db } from "@/lib/supabase/server";

type Row = {
  id: string; code: string | null; dealer_ref: string | null; statement: string | null; cust_name: string | null; due_date: string | null; urgent: boolean; qty: number | null;
  fabric_name: string | null; notes: string | null; wood_ready: string; fabric_ready: string; carp_sent_at: string | null; cut_sent_at: string | null; carp_printed_at: string | null; cut_printed_at: string | null;
};
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const jday = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(iso));

/** أيام الشغل من اليوم (بدون الجمعة). */
function workDays(n: number): string[] {
  const out: string[] = []; let d = today();
  while (out.length < n) { if (new Date(d + "T12:00:00Z").getUTCDay() !== 5) out.push(d); d = addDays(d, 1); }
  return out;
}

/** مهام النجار والقصيص: الطلبيات اللي انبعتت لسلتهم، مرتبة حسب الاستعجال وموعد التسليم وموزعة على الأيام. */
export async function WorkshopPlan({ canSet }: { canDone?: boolean; canSet: boolean }) {
  const sb = await db();
  const [{ data: v }, { data: st }] = await Promise.all([
    sb.from("kh_orders_v").select("id, code, dealer_ref, statement, cust_name, due_date, urgent, qty, fabric_name, notes, wood_ready, fabric_ready, carp_sent_at, cut_sent_at, carp_printed_at, cut_printed_at")
      .or("carp_sent_at.not.is.null,cut_sent_at.not.is.null").eq("cancelled", false).limit(2000),
    sb.from("kh_settings").select("value").eq("key", "workshop_plan").maybeSingle(),
  ]);
  const rows = (v ?? []) as Row[];
  const { data: dn } = rows.length ? await sb.from("kh_orders").select("id, carp_done_at, cut_done_at").in("id", rows.map((r) => r.id)) : { data: [] };
  const done = new Map((dn ?? []).map((x) => [x.id, x as { carp_done_at: string | null; cut_done_at: string | null }]));
  const cap = (st?.value ?? {}) as { carp?: number; cut?: number };
  const t = today();
  const label = (d: string, i: number) => (i === 0 ? "اليوم" : i === 1 ? "بكرة" : `${DAYS[new Date(d + "T12:00:00Z").getUTCDay()]} ${dshow(d)}`);

  const section = (kind: "carp" | "cut") => {
    const sentKey = kind === "carp" ? "carp_sent_at" : "cut_sent_at";
    const isReady = (r: Row) => (kind === "carp" ? r.wood_ready : r.fabric_ready) === "yes";
    const doneOf = (r: Row) => (isReady(r) ? done.get(r.id)?.[kind === "carp" ? "carp_done_at" : "cut_done_at"] ?? "x" : null);
    const mine = rows.filter((r) => r[sentKey]);
    const todo = mine.filter((r) => !doneOf(r)).sort((a, b) => Number(b.urgent) - Number(a.urgent) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || String(a[sentKey]).localeCompare(String(b[sentKey])));
    const finishedToday = mine.filter((r) => { const d = doneOf(r); return d && d !== "x" && jday(d) === t; });
    const per = Math.max(0, Number(kind === "carp" ? cap.carp : cap.cut) || 0);
    const days = workDays(per ? Math.max(1, Math.ceil(todo.length / per)) : 1);
    const groups = days.map((d, i) => ({ d, i, list: per ? todo.slice(i * per, (i + 1) * per) : todo }));
    const item = (r: Row, day: string | null, isDone: boolean) => {
      const late = !isDone && r.due_date && day && r.due_date < day;
      const printed = kind === "carp" ? r.carp_printed_at : r.cut_printed_at;
      return (
        <div key={r.id} className="wp-item">
          <div>
            <Link href={`/orders/${r.id}`} className="num" style={{ fontWeight: 800, color: "var(--br)" }}>{ono(r)}</Link>
            {" "}<HoverCard card={<><span className="hc-h">{ono(r)}</span><span>{r.statement}</span><span className="hc-r"><span>الوسيط</span><span>{r.cust_name ?? "—"}</span></span>{r.notes ? <span className="hc-box"><b>ملاحظات</b>{richText(r.notes)}</span> : null}</>}><b>{r.statement ?? "—"}</b></HoverCard>
            <div className="sub">{r.cust_name ?? ""}{r.qty ? ` · ${r.qty} قطع` : ""}{kind === "cut" && r.fabric_name ? ` · ${r.fabric_name}` : ""} · التسليم <span className="num">{dshow(r.due_date)}</span></div>
            <div className="fl" style={{ gap: 4, marginTop: 2 }}>
              {r.urgent ? <Tag tone="er">⚠ مستعجلة</Tag> : null}
              {late ? <Tag tone="er">بيتأخر عن موعد التسليم</Tag> : null}
              {printed ? <Tag tone="ok">انطبعت</Tag> : <Tag tone="wn">لسا ما انطبعت</Tag>}
              {r.notes ? <Tag tone="wn">📝 ملاحظات</Tag> : null}
            </div>
          </div>
          {isDone ? <Tag tone="ok">{kind === "carp" ? "✓ جاهزة خشب" : "✓ جاهزة قماش"}</Tag> : <Tag tone="mu">قيد الشغل</Tag>}
        </div>
      );
    };
    return (
      <div className="card wp-col">
        <div className="hd"><h2>{kind === "carp" ? "🪚 النجار" : "✂️ القصيص"}</h2><span className="sub">{todo.length} عليه · {finishedToday.length} خلصت اليوم{per ? ` · ${per} باليوم` : ""}</span>
          <Link href={kind === "carp" ? "/orders/carpenter" : "/orders/cutter"} className="btn sm">🖨 سلة الطباعة</Link></div>
        {todo.length === 0 ? <div className="empty">ما عليه طلبيات — ابعتله من سجل الطلبيات</div> : groups.filter((g) => g.list.length).map((g) => (
          <div key={g.d} className="wp-day">
            <div className="wp-dh"><b>{label(g.d, g.i)}</b><span className="sub">{g.list.length} طلبية</span></div>
            {g.list.map((r) => item(r, g.d, false))}
          </div>
        ))}
        {finishedToday.length ? (
          <div className="wp-day wp-done">
            <div className="wp-dh"><b>✓ خلصت اليوم</b><span className="sub">{finishedToday.length}</span></div>
            {finishedToday.map((r) => item(r, null, true))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div className="rowb">
        <div><h2 style={{ margin: 0 }}>طلبيات النجار والقصيص</h2><div className="sub">الطلبيات اللي بعتتها للسلة بتنزل هون مرتبة: المستعجلة أول وبعدها الأقرب موعد تسليم. اللي بيخلص بيتعلّم من سجل الطلبيات بخانة «جاهزة الخشب» أو «جاهزة القماش» (بعد ما تنطبع)، وبيطلع هون «خلصت اليوم» لحاله. والثنتين = جاهزة تصنيع. اللي ما خلص بيضل لليوم اللي بعده.</div></div>
        {canSet ? (
          <ActionForm action={savePlanCapacity} className="fl noprint">
            <label className="fld" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>النجار باليوم<input className="inp num" type="number" name="carp" min={0} max={99} defaultValue={cap.carp ?? 0} style={{ width: 70 }} /></label>
            <label className="fld" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>القصيص باليوم<input className="inp num" type="number" name="cut" min={0} max={99} defaultValue={cap.cut ?? 0} style={{ width: 70 }} /></label>
            <Submit>حفظ</Submit>
            <span className="sub">0 = بدون حد</span>
          </ActionForm>
        ) : null}
      </div>
      <div className="wp-grid">{section("carp")}{section("cut")}</div>
    </section>
  );
}
