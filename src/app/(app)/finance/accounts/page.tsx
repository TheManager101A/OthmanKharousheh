import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { Money, PageHead, SubNav, Tag } from "@/components/ui";
import { canEdit, requireModule } from "@/lib/auth";
import { ACC_TYPES, depth, descendants, loadAccounts, loadLines, natural, rollup } from "@/lib/accounting";
import { addAccount } from "../acc-actions";

/** دليل الحسابات بأرصدتها، زي الشامل. */
export default async function Accounts({ searchParams }: { searchParams: Promise<{ v?: string; parent?: string; q?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const v = sp.v === "new" && ed ? "new" : "tree";
  const accounts = await loadAccounts();
  const nav = <SubNav items={[{ href: "/finance/accounts", label: "دليل الحسابات", on: v === "tree" }, ...(ed ? [{ href: "/finance/accounts?v=new", label: "＋ حساب جديد", on: v === "new", add: true }] : [])]} />;
  if (v === "new") {
    const groups = accounts.filter((a) => a.is_group);
    const parent = groups.find((g) => g.id === sp.parent);
    const kids = parent ? accounts.filter((a) => a.parent_id === parent.id) : [];
    const suggest = parent ? (() => { const len = parent.code.length <= 2 ? 4 : parent.code.length + 4; const nums = kids.map((k) => Number(k.code)).filter((x) => String(x).length === len); return nums.length ? String(Math.max(...nums) + 1) : parent.code + "0".repeat(len - parent.code.length - 1) + "1"; })() : "";
    return (
      <>
        <PageHead title="حساب جديد" sub="الحساب الجديد بيتبع نوع الحساب الرئيسي اللي تحته. حسابات الزبائن والموردين بتنعمل لحالها أول ما ينضافوا." />
        {nav}
        <div className="card" style={{ maxWidth: 760 }}>
          <form method="get" className="fl"><input type="hidden" name="v" value="new" />
            <label className="fld" style={{ flex: 1 }}>الحساب الرئيسي<select className="sel" name="parent" defaultValue={sp.parent ?? ""}><option value="">— اختار —</option>{groups.map((g) => <option key={g.id} value={g.id}>{"— ".repeat(depth(accounts, g))}{g.code} {g.name}</option>)}</select></label>
            <button className="btn" style={{ alignSelf: "end" }}>اختيار</button>
          </form>
          {parent ? (
            <ActionForm action={addAccount} resetOnOk>
              <input type="hidden" name="parent_id" value={parent.id} />
              <div className="frm">
                <label className="fld">رمز الحساب<input className="inp num" name="code" defaultValue={suggest} required /></label>
                <label className="fld">اسم الحساب<input className="inp" name="name" required /></label>
                <label className="chk" style={{ alignSelf: "end", paddingBottom: 9 }}><input type="checkbox" name="is_group" /> حساب رئيسي (إله حسابات تحته)</label>
              </div>
              <Submit>إضافة الحساب</Submit>
            </ActionForm>
          ) : null}
        </div>
      </>
    );
  }
  const totals = rollup(accounts, await loadLines());
  // بحث بدليل الحسابات: الحساب اللي بيطابق مع الحسابات الرئيسية فوقه
  const term = (sp.q ?? "").trim();
  const shown = !term ? accounts : (() => {
    const hit = accounts.filter((a) => a.name.includes(term) || a.code.startsWith(term));
    const keep = new Set<string>();
    hit.forEach((a) => { let x: typeof a | undefined = a; while (x) { keep.add(x.id); x = accounts.find((y) => y.id === x!.parent_id); } descendants(accounts, a.id).forEach((d) => keep.add(d)); });
    return accounts.filter((a) => keep.has(a.id));
  })();
  return (
    <>
      <PageHead title="دليل الحسابات" sub="كل حساب بمجموع حركاته المدينة والدائنة ورصيده. اكبس على أي حساب لكشف حسابه." />
      {nav}
      <div className="card">
        <form method="get" className="filters"><label className="fld" style={{ flex: 1, maxWidth: 380 }}>بحث بالدليل<input className="inp" name="q" defaultValue={sp.q} placeholder="اسم الحساب أو رقمه (مثال: كهرباء، 1104، اسم الزبون)" /></label></form>
        <div className="tw"><table className="acc-tree">
          <thead><tr><th>رمز الحساب</th><th>اسم الحساب</th><th>النوع</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead>
          <tbody>{shown.map((a) => {
            const s = totals.get(a.id) ?? { d: 0, c: 0 };
            const bal = natural(a, s);
            const dp = depth(accounts, a);
            return (
              <tr key={a.id} className={a.is_group ? "grp" : ""}>
                <td className="num">{a.code}</td>
                <td style={{ paddingInlineStart: 10 + dp * 22 }}><Link href={`/finance/ledger?r=statement&acc=${a.id}`}>{a.is_group ? <b>{a.name}</b> : a.name}</Link>{a.customer_id ? <> <Tag tone="mu">وسيط</Tag></> : a.supplier_id ? <> <Tag tone="mu">مورد</Tag></> : null}</td>
                <td className="sub">{ACC_TYPES[a.type]}</td>
                <td>{s.d ? <Money v={s.d} /> : "—"}</td><td>{s.c ? <Money v={s.c} /> : "—"}</td>
                <td>{s.d || s.c ? <b><Money v={Math.abs(bal)} className={bal < 0 ? "late" : ""} /> <span className="sub">{(bal >= 0) === (a.type === "asset" || a.type === "expense") ? "مدين" : "دائن"}</span></b> : "—"}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      </div>
    </>
  );
}
