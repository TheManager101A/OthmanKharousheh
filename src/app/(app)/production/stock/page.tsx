import { redirect } from "next/navigation";
import { canView, requireModule } from "@/lib/auth";

/** «البضاعة الجاهزة» انشالت: الطلبيات الجاهزة بتظهر مباشرة بالنقل. الروابط القديمة بتتحوّل. */
export default async function CompanyStock() {
  const me = await requireModule("inv");
  redirect(canView(me, "deliv") ? "/delivery" : "/production/materials");
}
