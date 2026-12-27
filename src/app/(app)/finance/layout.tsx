import { ModuleTop } from "@/components/nav";
import { requireModule } from "@/lib/auth";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  await requireModule("fin");
  return (
    <>
      <ModuleTop title="المالية والمحاسبة" tabs={[
        { href: "/finance/vouchers", label: "السندات والقيود" },
        { href: "/finance/invoices", label: "الفواتير" },
        { href: "/finance/payments", label: "المقبوضات" },
        { href: "/finance/cheques", label: "الشيكات" },
        { href: "/finance/expenses", label: "المصروفات" },
        { href: "/finance/purchases", label: "المشتريات" },
        { href: "/finance/customers", label: "الزبائن" },
        { href: "/finance/suppliers", label: "الموردون" },
        { href: "/finance/items", label: "الأصناف" },
        { href: "/finance/accounts", label: "دليل الحسابات" },
        { href: "/finance/ledger", label: "التقارير المحاسبية" },
        { href: "/finance/report", label: "الجرد المالي" },
      ]} />
      <div className="page">
        <form method="get" action="/finance/search" className="osearch noprint" role="search">
          <span className="osearch-ic" aria-hidden="true">🔎</span>
          <input name="q" placeholder="بحث بالمالية: رقم شيك، رقم سند، رقم فاتورة، زبون، مورد، حساب… أو «شيكات»" aria-label="بحث بالمالية" autoComplete="off" />
        </form>
        {children}
      </div>
    </>
  );
}
