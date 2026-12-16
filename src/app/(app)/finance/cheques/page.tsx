import Link from "next/link";
import { ChequeTag, Empty, Kpi, Money, Opts, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { dshow, today } from "@/lib/format";
import { CHEQUE_STATUS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { setChequeStatus } from "../actions";

export default async function Cheques({ searchParams }: { searchParams: Promise<{ st?: string }> }) {
  const me = await requireModule("fin");
  const { st } = await searchParams;
  const sb = await db();
  let q = sb.from("kh_payments").select("*, kh_customers(id, name), kh_orders(id, code)").eq("method", "cheque").order("cheque_due", { ascending: true, nullsFirst: false });
  if (st) q = q.eq("cheque_status", st);
  const { data } = await q;
  const rows = data ?? [];
  const t = today();
  const sum = (s: string) => rows.filter((r) => r.cheque_status === s).reduce((a, r) => a + Number(r.amount), 0);
  const ed = canEdit(me, "fin");
  return (
    <>
      <PageHead title="محفظة الشيكات" sub="الشيكات المستلمة من الزبائن: بانتظار الإيداع ← مودع ← محصّل أو مرتجع. الشيك المرتجع بينشال من رصيد الزبون المدفوع تلقائياً.">
        <form method="get" className="fl"><select className="sel" name="st" defaultValue={st ?? ""} style={{ height: 32 }}><Opts empty="كل الحالات" list={Object.entries(CHEQUE_STATUS).map(([k, v]) => [k, v.label])} /></select><button className="btn sm">عرض</button></form>
      </PageHead>
      <div className="kpis">
        <Kpi label="بانتظار الإيداع" value={<Money v={sum("pending")} />} />
        <Kpi label="مودعة" value={<Money v={sum("deposited")} />} />
        <Kpi label="محصّلة" value={<Money v={sum("cleared")} />} />
        <Kpi label="مرتجعة" value={<Money v={sum("bounced")} />} alert={sum("bounced") > 0} />
      </div>
      <div className="card">
        {rows.length === 0 ? <Empty>لا شيكات</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>رقم الشيك</th><th>البنك</th><th>الزبون</th><th>الطلبية</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{rows.map((c) => {
              const cu = c.kh_customers as { id: string; name: string } | null, o = c.kh_orders as { id: string; code: string } | null;
              const due = c.cheque_due && c.cheque_due <= t && c.cheque_status === "pending";
              return (
                <tr key={c.id}><td className="num"><b>{c.cheque_no ?? "—"}</b></td><td>{c.cheque_bank ?? "—"}</td><td>{cu ? <Link href={`/customers/${cu.id}`}>{cu.name}</Link> : "—"}</td><td className="num">{o?.code ?? "—"}</td>
                  <td><b><Money v={c.amount} /></b></td><td className={`num${due ? " late" : ""}`}>{dshow(c.cheque_due)}{due ? " ⚠" : ""}</td><td><ChequeTag s={c.cheque_status ?? "pending"} /></td>
                  <td style={{ whiteSpace: "nowrap" }}>{ed ? (
                    <span className="acts">
                      {c.cheque_status === "pending" ? <form action={setChequeStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="deposited" /><button className="btn sm">إيداع</button></form> : null}
                      {c.cheque_status === "deposited" || c.cheque_status === "pending" ? <form action={setChequeStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="cleared" /><button className="btn sm pri">تحصيل</button></form> : null}
                      {c.cheque_status !== "bounced" && c.cheque_status !== "cleared" ? <form action={setChequeStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="bounced" /><button className="btn sm dng">ارتجاع</button></form> : null}
                    </span>
                  ) : null}</td></tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
