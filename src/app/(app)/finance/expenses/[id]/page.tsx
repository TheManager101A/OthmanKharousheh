import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ConfirmButton } from "@/components/forms";
import { InfoList, Money, PageHead } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { dshow, dtshow } from "@/lib/format";
import { EXPENSE_CATS, PAY_METHODS } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { deleteExpense } from "../../actions";

export default async function ExpenseView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const sp = await searchParams;
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: x }, staff, { data: lines }] = await Promise.all([sb.from("kh_expenses").select("*").eq("id", id).maybeSingle(), staffDirectory(), sb.from("kh_expense_lines").select("*, kh_accounts(code, name)").eq("expense_id", id).order("sort")]);
  if (!x) notFound();
  async function del(fd: FormData) { "use server"; await deleteExpense(fd); redirect("/finance/expenses"); }
  return (
    <>
      <PageHead title="تفاصيل المصروف"><Link href="/finance/expenses" className="btn">→ رجوع</Link></PageHead>
      {sp.created ? <div className="msg-ok" style={{ marginBottom: 12 }}>انحفظ سند المصاريف وانعمل قيده ✓</div> : null}
      <div className="card" style={{ maxWidth: 820 }}>
        <InfoList rows={[
          ["البيان", x.description], ["المبلغ", <Money key="a" v={x.amount} />], ["البند", (lines ?? []).length ? `${(lines ?? []).length} بنود` : EXPENSE_CATS[x.category] ?? x.category],
          ["طريقة الدفع", PAY_METHODS[x.method] ?? x.method], ["التاريخ", dshow(x.spent_on)],
          ["سجّله", `${staff.find((s) => s.id === x.created_by)?.full_name ?? "—"} — ${dtshow(x.created_at)}`],
        ]} />
        {(lines ?? []).length ? (
          <div className="tw" style={{ margin: "10px 0" }}><table>
            <thead><tr><th>المصروف</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
            <tbody>{(lines ?? []).map((l) => { const a = l.kh_accounts as { code: string; name: string } | null; return <tr key={l.id}><td>{a ? `${a.code} — ${a.name}` : "—"}</td><td><Money v={l.amount} /></td><td className="sub">{l.note ?? ""}</td></tr>; })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td>المجموع</td><td><Money v={x.amount} /></td><td></td></tr></tfoot>
          </table></div>
        ) : null}
        {canEdit(me, "fin") ? <form action={del}><input type="hidden" name="id" value={x.id} /><ConfirmButton message="حذف المصروف؟">حذف المصروف</ConfirmButton></form> : null}
      </div>
    </>
  );
}
