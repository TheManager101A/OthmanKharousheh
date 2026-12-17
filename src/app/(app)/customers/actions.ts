"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEdit, getMe, guard } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { FS } from "@/components/forms";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

function row(fd: FormData) {
  return {
    name: str(fd, "name"), phone: orNull(str(fd, "phone")), phone2: orNull(str(fd, "phone2")), city: orNull(str(fd, "city")),
    region: str(fd, "region") === "i" ? "i" : "w", address: orNull(str(fd, "address")), notes: orNull(str(fd, "notes")),
  };
}

export async function addCustomer(_p: FS, fd: FormData): Promise<FS> {
  await guard("customers", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الزبون" };
  const sb = await db();
  const { data, error } = await sb.from("kh_customers").insert(row(fd)).select("id").single();
  if (error || !data) return { error: "ما قدرت أضيف الزبون" };
  revalidatePath("/customers", "layout");
  redirect(`/customers/${data.id}`);
}

export async function updateCustomer(_p: FS, fd: FormData): Promise<FS> {
  await guard("customers", "e");
  if (!str(fd, "name")) return { error: "اكتب اسم الزبون" };
  const sb = await db();
  const { error } = await sb.from("kh_customers").update(row(fd)).eq("id", str(fd, "id"));
  if (error) return { error: "ما قدرت أحفظ" };
  revalidatePath("/customers", "layout");
  return { ok: "تم الحفظ" };
}

export async function deleteCustomer(fd: FormData) {
  await guard("customers", "m");
  const sb = await db();
  await sb.from("kh_customers").delete().eq("id", str(fd, "id"));
  revalidatePath("/customers", "layout");
  redirect("/customers");
}

/** Several cheques at once for a customer (optionally for one order). They show in the finance cheque portfolio. */
export async function addCheques(_p: FS, fd: FormData): Promise<FS> {
  const me = await getMe();
  if (!me || !(canEdit(me, "fin") || canEdit(me, "orders") || canEdit(me, "customers"))) return { error: "لا تملك صلاحية تسجيل شيكات" };
  const sb = await db();
  const nos = fd.getAll("no").map(String), banks = fd.getAll("bank").map(String), dues = fd.getAll("due").map(String), amts = fd.getAll("amount").map(Number);
  const rows = nos.map((n, i) => ({ n: n.trim(), bank: (banks[i] ?? "").trim(), due: dues[i] || null, amount: amts[i] })).filter((r) => r.amount > 0);
  if (!rows.length) return { error: "أدخل شيك واحد على الأقل بمبلغ" };
  const customer = str(fd, "customer_id"), order = orNull(str(fd, "order_id"));
  const { error } = await sb.from("kh_payments").insert(rows.map((r) => ({
    customer_id: customer, order_id: order, amount: r.amount, method: "cheque", cheque_no: r.n || null, cheque_bank: r.bank || null,
    cheque_due: r.due, cheque_status: "pending", note: "شيكات الزبون", created_by: me.id,
  })));
  if (error) return { error: "ما قدرت أسجّل الشيكات — تأكد من صلاحيتك" };
  if (order) await sb.from("kh_order_log").insert({ order_id: order, staff_name: me.name, text: `استلام ${rows.length} شيك بمجموع ${rows.reduce((a, r) => a + r.amount, 0)} ₪` });
  revalidatePath("/customers", "layout");
  revalidatePath("/finance", "layout");
  revalidatePath("/orders", "layout");
  return { ok: `سُجّل ${rows.length} شيك — ظاهرة بمحفظة الشيكات` };
}
