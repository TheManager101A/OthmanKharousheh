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

export default async function ExpenseView({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireModule("fin");
  const { id } = await params;
  const sb = await db();
  const [{ data: x }, staff] = await Promise.all([sb.from("kh_expenses").select("*").eq("id", id).maybeSingle(), staffDirectory()]);
  if (!x) notFound();
  async function del(fd: FormData) { "use server"; await deleteExpense(fd); redirect("/finance/expenses"); }
  return (
    <>
      <PageHead title="تفاصيل المصروف"><Link href="/finance/expenses" className="btn">→ رجوع</Link></PageHead>
      <div className="card" style={{ maxWidth: 820 }}>
        <InfoList rows={[
          ["البيان", x.description], ["المبلغ", <Money key="a" v={x.amount} />], ["البند", EXPENSE_CATS[x.category] ?? x.category],
          ["طريقة الدفع", PAY_METHODS[x.method] ?? x.method], ["التاريخ", dshow(x.spent_on)],
          ["سجّله", `${staff.find((s) => s.id === x.created_by)?.full_name ?? "—"} — ${dtshow(x.created_at)}`],
        ]} />
        {canEdit(me, "fin") ? <form action={del}><input type="hidden" name="id" value={x.id} /><ConfirmButton message="حذف المصروف؟">حذف المصروف</ConfirmButton></form> : null}
      </div>
    </>
  );
}
