import { PosScreen } from "@/components/pos-screen";
import { PageHead } from "@/components/ui";
import { canAppr, canEdit, requireModule } from "@/lib/auth";
import { db } from "@/lib/supabase/server";

export default async function Pos() {
  const me = await requireModule("pos");
  const sb = await db();
  const [{ data: p }, { data: c }] = await Promise.all([
    sb.from("kh_products").select("id, name, price, stock, barcode").eq("active", true).order("name"),
    sb.from("kh_customers").select("name").order("name").limit(3000),
  ]);
  return (
    <>
      <PageHead title="نقطة البيع" sub="بيع مباشر من المعرض للمنتجات الجاهزة. بتنعمل فاتورة فوراً، وبتنسجّل كطلبية مباعة ومحمّلة في السجل، وبينقص المخزون." />
      <PosScreen
        products={(p ?? []).map((x) => ({ ...x, price: Number(x.price), stock: Number(x.stock) }))}
        customers={(c ?? []).map((x) => x.name)} canEdit={canEdit(me, "pos")} canApprove={canAppr(me, "pos")}
      />
    </>
  );
}
