import { requireModule } from "@/lib/auth";

/** أول صفحة: فاضية بشعار الشركة، والبيانات بتظهر من التبويبات فوق. */
export default async function DashHome() {
  await requireModule("dash");
  return (
    <div className="dash-home" aria-label="مفروشات عثمان خروشة">
      <img src="/logo.png" alt="" />
    </div>
  );
}
