import Link from "next/link";
import { PrintButton } from "@/components/forms";
import { SearchSelect } from "@/components/search-select";
import { Empty, Money, PageHead, SubNav } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { ACC_TYPES, type Account, accBySys, debitNature, depth, descendants, type JLine, loadAccounts, loadLines, natural, rollup, VOUCHER_KINDS } from "@/lib/accounting";
import { company } from "@/lib/data";
import { dshow, fmt, today } from "@/lib/format";

const REPORTS: [string, string][] = [["statement", "كشف حساب"], ["trial", "ميزان المراجعة"], ["daybook", "دفتر اليومية"], ["pl", "قائمة الدخل"], ["bs", "الميزانية العمومية"]];
const DAYBOOK: [string, string][] = [["all", "كل الحركات"], ["cash", "حركات الصندوق"], ["bank", "حركات البنك"], ["sale", "المبيعات"], ["purchase", "المشتريات"], ["receipt", "سندات القبض"], ["payment", "سندات الصرف"], ["journal", "سندات القيد"], ["cheque", "حركات الشيكات"]];
const dayBefore = (d: string) => new Date(Date.parse(d + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);

/** التقارير المحاسبية بنفس مسميات الشامل. */
export default async function Ledger({ searchParams }: { searchParams: Promise<{ r?: string; acc?: string; from?: string; to?: string; t?: string }> }) {
  await requireModule("fin");
  const sp = await searchParams;
  const r = REPORTS.some(([k]) => k === sp.r) ? sp.r! : "statement";
  const t = today();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : `${t.slice(0, 4)}-01-01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : t;
  const [accounts, co] = await Promise.all([loadAccounts(), company()]);
  const qs = (k: string) => `/finance/ledger?r=${k}&from=${from}&to=${to}${sp.acc ? `&acc=${sp.acc}` : ""}`;
  const dt = DAYBOOK.some(([k]) => k === sp.t) ? sp.t! : "all";
  const title = REPORTS.find(([k]) => k === r)![1];

  const filters = (
    <div className="card noprint">
      <form method="get" className="filters">
        <input type="hidden" name="r" value={r} />
        {r === "statement" ? (
          <label className="fld" style={{ flex: 1, minWidth: 300 }}>الحساب<SearchSelect name="acc" defaultValue={sp.acc ?? ""} placeholder="ابحث باسم الحساب أو رقمه (زبون، مورد، صندوق…)"
            options={accounts.filter((a) => a.active).map((a) => ({ id: a.id, label: `${a.code} — ${a.name}`, sub: a.is_group ? "حساب رئيسي" : a.customer_id ? "زبون" : a.supplier_id ? "مورد" : ACC_TYPES[a.type] }))} /></label>
        ) : null}
        {r === "daybook" ? <input type="hidden" name="t" value={dt} /> : null}
        {r !== "bs" ? <label className="fld">من تاريخ<input className="inp" type="date" name="from" defaultValue={from} /></label> : null}
        <label className="fld">{r === "bs" ? "كما في تاريخ" : "إلى تاريخ"}<input className="inp" type="date" name="to" defaultValue={to} /></label>
        <span style={{ marginInlineStart: "auto" }}><PrintButton /></span>
      </form>
    </div>
  );
  const head = (sub: string) => (
    <div className="rowb" style={{ borderBottom: "3px solid #2a1f17", paddingBottom: 10, marginBottom: 10 }}>
      <div><b style={{ fontSize: 17 }}>{co.name}</b><div className="sub">{sub}</div></div><b>{title}</b>
    </div>
  );

  let body: React.ReactNode = null;
  if (r === "statement") {
    const acc = accounts.find((a) => a.id === sp.acc);
    if (!acc) body = <Empty>اختار الحساب من فوق</Empty>;
    else {
      const ids = descendants(accounts, acc.id);
      const [before, lines] = await Promise.all([loadLines({ to: dayBefore(from), accountIds: ids }), loadLines({ from, to, accountIds: ids })]);
      const sign = debitNature(acc.type) ? 1 : -1;
      let run = before.reduce((s, l) => s + (l.debit - l.credit) * sign, 0);
      const opening = run;
      const name = (id: string) => accounts.find((a) => a.id === id);
      body = (
        <div className="sheet">
          {head(`${acc.code} — ${acc.name} · من ${dshow(from)} إلى ${dshow(to)}`)}
          <table>
            <thead><tr><th>التاريخ</th><th>السند</th><th>البيان</th>{acc.is_group ? <th>الحساب</th> : null}<th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead>
            <tbody>
              <tr className="grp"><td colSpan={acc.is_group ? 6 : 5}><b>رصيد أول المدة</b></td><td className="num"><b>{fmt(opening)}</b></td></tr>
              {lines.map((l) => { run += (l.debit - l.credit) * sign; return (
                <tr key={l.id}><td className="num">{dshow(l.entry_date)}</td><td><Link href={`/finance/vouchers/${l.journal_id}`} className="num">{VOUCHER_KINDS[l.kind] ?? l.kind} {l.no}</Link></td><td>{l.description}{l.note ? <div className="sub">{l.note}</div> : null}</td>
                  {acc.is_group ? <td className="sub">{name(l.account_id)?.name}</td> : null}
                  <td className="num">{l.debit ? fmt(l.debit) : ""}</td><td className="num">{l.credit ? fmt(l.credit) : ""}</td><td className="num">{fmt(run)}</td></tr>
              ); })}
            </tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={acc.is_group ? 4 : 3}>مجموع الحركة</td><td className="num">{fmt(lines.reduce((s, l) => s + l.debit, 0))}</td><td className="num">{fmt(lines.reduce((s, l) => s + l.credit, 0))}</td><td className="num">{fmt(run)} {run >= 0 ? (sign > 0 ? "مدين" : "دائن") : (sign > 0 ? "دائن" : "مدين")}</td></tr></tfoot>
          </table>
        </div>
      );
    }
  } else if (r === "trial") {
    const lines = await loadLines({ to });
    const inPeriod = lines.filter((l) => l.entry_date >= from);
    const open = rollup(accounts, lines.filter((l) => l.entry_date < from)), mov = rollup(accounts, inPeriod), end = rollup(accounts, lines);
    const shown = accounts.filter((a) => { const e = end.get(a.id); return e && (e.d || e.c); });
    const leaves = shown.filter((a) => !a.is_group);
    const sum = (m: Map<string, { d: number; c: number }>, f: (x: { d: number; c: number }) => number) => leaves.reduce((s, a) => s + f(m.get(a.id) ?? { d: 0, c: 0 }), 0);
    const bal = (x: { d: number; c: number }) => x.d - x.c;
    body = (
      <div className="sheet">
        {head(`من ${dshow(from)} إلى ${dshow(to)}`)}
        {shown.length === 0 ? <Empty>ما في حركات</Empty> : (
          <div className="tw"><table className="acc-tree">
            <thead><tr><th rowSpan={2}>رمز</th><th rowSpan={2}>اسم الحساب</th><th colSpan={2}>رصيد أول المدة</th><th colSpan={2}>حركة الفترة</th><th colSpan={2}>الرصيد الختامي</th></tr>
              <tr><th>مدين</th><th>دائن</th><th>مدين</th><th>دائن</th><th>مدين</th><th>دائن</th></tr></thead>
            <tbody>{shown.map((a) => {
              const o = open.get(a.id) ?? { d: 0, c: 0 }, m = mov.get(a.id) ?? { d: 0, c: 0 }, e = end.get(a.id) ?? { d: 0, c: 0 };
              const ob = bal(o), eb = bal(e);
              return (
                <tr key={a.id} className={a.is_group ? "grp" : ""}><td className="num">{a.code}</td><td style={{ paddingInlineStart: 10 + depth(accounts, a) * 18 }}>{a.is_group ? <b>{a.name}</b> : <Link href={qs("statement").replace(/&acc=[^&]*/, "") + `&acc=${a.id}`}>{a.name}</Link>}</td>
                  <td className="num">{ob > 0 ? fmt(ob) : ""}</td><td className="num">{ob < 0 ? fmt(-ob) : ""}</td>
                  <td className="num">{m.d ? fmt(m.d) : ""}</td><td className="num">{m.c ? fmt(m.c) : ""}</td>
                  <td className="num">{eb > 0 ? fmt(eb) : ""}</td><td className="num">{eb < 0 ? fmt(-eb) : ""}</td></tr>
              );
            })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={2}>المجموع</td>
              <td className="num">{fmt(sum(open, (x) => Math.max(0, bal(x))))}</td><td className="num">{fmt(sum(open, (x) => Math.max(0, -bal(x))))}</td>
              <td className="num">{fmt(sum(mov, (x) => x.d))}</td><td className="num">{fmt(sum(mov, (x) => x.c))}</td>
              <td className="num">{fmt(sum(end, (x) => Math.max(0, bal(x))))}</td><td className="num">{fmt(sum(end, (x) => Math.max(0, -bal(x))))}</td></tr></tfoot>
          </table></div>
        )}
      </div>
    );
  } else if (r === "daybook") {
    const tabs = <div className="fl noprint" style={{ gap: 6, marginBottom: 10 }}>{DAYBOOK.map(([k, l]) => <Link key={k} href={`/finance/ledger?r=daybook&from=${from}&to=${to}&t=${k}`} className={`pill${dt === k ? " on" : ""}`}>{l}</Link>)}</div>;
    const acc = (id: string) => accounts.find((a) => a.id === id);
    if (dt === "cash" || dt === "bank") {
      // دفتر الصندوق / البنك: حركات هالحساب بس، مع الرصيد
      const box = accBySys(accounts, dt)!;
      const [before, lines] = await Promise.all([loadLines({ to: dayBefore(from), accountIds: [box.id] }), loadLines({ from, to, accountIds: [box.id] })]);
      const all = await loadLines({ from, to });
      const counter = (l: JLine) => all.filter((x) => x.journal_id === l.journal_id && x.account_id !== box.id && (l.debit ? x.credit : x.debit)).map((x) => acc(x.account_id)?.name).filter(Boolean).join("، ");
      let run = before.reduce((s2, l) => s2 + l.debit - l.credit, 0);
      const opening = run;
      body = (
        <div className="sheet">
          {tabs}
          {head(`${box.name} · من ${dshow(from)} إلى ${dshow(to)}`)}
          <table>
            <thead><tr><th>التاريخ</th><th>السند</th><th>البيان</th><th>الحساب المقابل</th><th>داخل (مدين)</th><th>طالع (دائن)</th><th>الرصيد</th></tr></thead>
            <tbody>
              <tr className="grp"><td colSpan={6}><b>رصيد أول المدة</b></td><td className="num"><b>{fmt(opening)}</b></td></tr>
              {lines.length === 0 ? <tr><td colSpan={7}><Empty>ما في حركات على {box.name} بهالفترة</Empty></td></tr> : lines.map((l) => { run += l.debit - l.credit; return (
                <tr key={l.id}><td className="num">{dshow(l.entry_date)}</td><td><Link href={`/finance/vouchers/${l.journal_id}`} className="num">{VOUCHER_KINDS[l.kind] ?? l.kind} {l.no}</Link></td><td>{l.description}</td><td className="sub">{counter(l)}</td>
                  <td className="num">{l.debit ? fmt(l.debit) : ""}</td><td className="num">{l.credit ? fmt(l.credit) : ""}</td><td className="num">{fmt(run)}</td></tr>
              ); })}
            </tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={4}>مجموع الحركة</td><td className="num">{fmt(lines.reduce((s2, l) => s2 + l.debit, 0))}</td><td className="num">{fmt(lines.reduce((s2, l) => s2 + l.credit, 0))}</td><td className="num">{fmt(run)}</td></tr></tfoot>
          </table>
        </div>
      );
    } else {
      const lines = (await loadLines({ from, to })).filter((l) => dt === "all" ? true : dt === "cheque" ? l.ref_table === "cheque_move" : dt === "journal" ? l.kind === "journal" && l.ref_table !== "cheque_move" : l.kind === dt);
      const byJ = new Map<string, JLine[]>();
      lines.forEach((l) => byJ.set(l.journal_id, [...(byJ.get(l.journal_id) ?? []), l]));
      body = (
        <div className="sheet">
          {tabs}
          {head(`${DAYBOOK.find(([k]) => k === dt)![1]} · من ${dshow(from)} إلى ${dshow(to)}`)}
          {byJ.size === 0 ? <Empty>ما في قيود بهالفترة</Empty> : (
            <table>
              <thead><tr><th>التاريخ</th><th>السند</th><th>الحساب</th><th>مدين</th><th>دائن</th></tr></thead>
              {[...byJ.values()].map((ls) => (
                <tbody key={ls[0].journal_id} className="jgroup">
                  <tr className="grp"><td className="num">{dshow(ls[0].entry_date)}</td><td><Link href={`/finance/vouchers/${ls[0].journal_id}`} className="num">{ls[0].ref_table === "cheque_move" ? "حركة شيك" : VOUCHER_KINDS[ls[0].kind]} {ls[0].no}</Link></td><td colSpan={3}>{ls[0].description}</td></tr>
                  {ls.map((l) => <tr key={l.id}><td></td><td></td><td style={{ paddingInlineStart: l.credit ? 34 : 10 }}>{l.credit ? "إلى ح/ " : "من ح/ "}{acc(l.account_id)?.name}{l.note ? <span className="sub"> — {l.note}</span> : null}</td><td className="num">{l.debit ? fmt(l.debit) : ""}</td><td className="num">{l.credit ? fmt(l.credit) : ""}</td></tr>)}
                </tbody>
              ))}
              <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={3}>المجموع ({byJ.size} سند)</td><td className="num">{fmt(lines.reduce((s2, l) => s2 + l.debit, 0))}</td><td className="num">{fmt(lines.reduce((s2, l) => s2 + l.credit, 0))}</td></tr></tfoot>
            </table>
          )}
        </div>
      );
    }
  } else if (r === "pl") {
    // قائمة الدخل: المبيعات والإيرادات − تكلفة المبيعات (المشتريات) = مجمل الربح − المصاريف الإدارية والعمومية = صافي الربح
    const tot = rollup(accounts, await loadLines({ from, to }));
    const val = (a: Account) => natural(a, tot.get(a.id) ?? { d: 0, c: 0 });
    const has = (a: Account) => { const x = tot.get(a.id); return !!x && (x.d || x.c); };
    const g = (code: string) => accounts.find((a) => a.code === code);
    const under = (root: Account | undefined) => (root ? accounts.filter((a) => a.id !== root.id && descendants(accounts, root.id).includes(a.id) && has(a)) : []);
    const rev = accounts.find((a) => a.type === "revenue" && !a.parent_id), cogs = g("51"), adm = g("52"), exp = accounts.find((a) => a.type === "expense" && !a.parent_id);
    const R = rev ? val(rev) : 0, C = cogs ? val(cogs) : 0, E = exp ? val(exp) : 0, A = E - C;
    const otherExp = exp ? accounts.filter((a) => a.parent_id === exp.id && a.id !== cogs?.id && a.id !== adm?.id && has(a)) : [];
    const rows = (list: Account[], base: number) => list.map((a) => <tr key={a.id} className={a.is_group ? "grp" : ""}><td style={{ paddingInlineStart: 18 + Math.max(0, depth(accounts, a) - base) * 18 }}>{a.is_group ? <b>{a.name}</b> : <Link href={`/finance/ledger?r=statement&acc=${a.id}&from=${from}&to=${to}`}>{a.name}</Link>}</td><td className="num">{fmt(val(a))}</td></tr>);
    body = (
      <div className="sheet" style={{ maxWidth: 820 }}>
        {head(`للفترة من ${dshow(from)} إلى ${dshow(to)}`)}
        <table>
          <tbody>
            <tr className="grp"><td><b>الإيرادات</b></td><td></td></tr>{rows(under(rev), 1)}
            <tr style={{ fontWeight: 700 }}><td>صافي المبيعات والإيرادات</td><td className="num">{fmt(R)}</td></tr>
            <tr className="grp"><td><b>تكلفة المبيعات (المشتريات وتكلفة الإنتاج)</b></td><td></td></tr>{rows(under(cogs), 2)}
            <tr style={{ fontWeight: 700 }}><td>مجموع تكلفة المبيعات</td><td className="num">({fmt(C)})</td></tr>
            <tr style={{ fontWeight: 700, background: "#f7f1e6" }}><td>مجمل الربح</td><td className="num">{fmt(R - C)}</td></tr>
            <tr className="grp"><td><b>المصاريف الإدارية والعمومية</b></td><td></td></tr>{rows(under(adm), 2)}{otherExp.length ? rows(otherExp, 1) : null}
            <tr style={{ fontWeight: 700 }}><td>مجموع المصاريف</td><td className="num">({fmt(A)})</td></tr>
          </tbody>
          <tfoot><tr style={{ fontWeight: 700, fontSize: 16 }}><td>{R - E >= 0 ? "صافي الربح" : "صافي الخسارة"}</td><td className="num"><Money v={Math.abs(R - E)} className={R - E < 0 ? "late" : ""} /></td></tr></tfoot>
        </table>
      </div>
    );
  } else {
    const tot = rollup(accounts, await loadLines({ to }));
    const val = (a: Account) => natural(a, tot.get(a.id) ?? { d: 0, c: 0 });
    const root = (type: string) => accounts.find((a) => a.type === type && !a.parent_id);
    const profit = (root("revenue") ? val(root("revenue")!) : 0) - (root("expense") ? val(root("expense")!) : 0);
    const block = (type: "asset" | "liability" | "equity") => accounts.filter((a) => a.type === type && a.parent_id && (tot.get(a.id)?.d || tot.get(a.id)?.c))
      .map((a) => <tr key={a.id} className={a.is_group ? "grp" : ""}><td style={{ paddingInlineStart: 10 + (depth(accounts, a) - 1) * 18 }}>{a.is_group ? <b>{a.name}</b> : a.name}</td><td className="num">{fmt(val(a))}</td></tr>);
    const A = root("asset") ? val(root("asset")!) : 0, L = root("liability") ? val(root("liability")!) : 0, Q = root("equity") ? val(root("equity")!) : 0;
    body = (
      <div className="sheet">
        {head(`كما في ${dshow(to)}`)}
        <div className="grid g2">
          <table><tbody>
            <tr className="grp"><td><b>الموجودات</b></td><td></td></tr>{block("asset")}
          </tbody><tfoot><tr style={{ fontWeight: 700 }}><td>مجموع الموجودات</td><td className="num">{fmt(A)}</td></tr></tfoot></table>
          <table><tbody>
            <tr className="grp"><td><b>المطلوبات</b></td><td></td></tr>{block("liability")}
            <tr style={{ fontWeight: 700 }}><td>مجموع المطلوبات</td><td className="num">{fmt(L)}</td></tr>
            <tr className="grp"><td><b>حقوق الملكية</b></td><td></td></tr>{block("equity")}
            <tr><td>{profit >= 0 ? "صافي ربح الفترة" : "صافي خسارة الفترة"}</td><td className="num">{fmt(profit)}</td></tr>
            <tr style={{ fontWeight: 700 }}><td>مجموع حقوق الملكية</td><td className="num">{fmt(Q + profit)}</td></tr>
          </tbody><tfoot><tr style={{ fontWeight: 700 }}><td>مجموع المطلوبات وحقوق الملكية</td><td className="num">{fmt(L + Q + profit)}</td></tr></tfoot></table>
        </div>
        {Math.abs(A - (L + Q + profit)) > 0.01 ? <div className="msg-er">الميزانية مش متوازنة بفرق {fmt(A - (L + Q + profit))}</div> : null}
      </div>
    );
  }

  return (
    <>
      <PageHead title="التقارير المحاسبية" sub="كشف حساب (مع بحث عن الحساب)، ميزان المراجعة، دفتر اليومية مفصول حسب نوع الحركة، قائمة الدخل والميزانية العمومية — من القيود المحاسبية." />
      <SubNav items={REPORTS.map(([k, l]) => ({ href: qs(k), label: l, on: r === k }))} />
      {filters}
      {body}
    </>
  );
}
