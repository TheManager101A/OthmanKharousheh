import Link from "next/link";
import { Empty, Money, PageHead, SubNav, Tag } from "@/components/ui";
import { HScroll } from "@/components/hscroll";
import { canEdit, requireModule } from "@/lib/auth";
import { accBySys, accOptions, CHQ_STATUS, loadAccounts } from "@/lib/accounting";
import { dshow, today } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import { chequeMoveForm } from "../pro-actions";

const IN_VIEWS: [string, string][] = [["all", "الكل"], ["portfolio", "بالمحفظة"], ["due", "مستحقة اليوم أو قبل"], ["deposited", "محوّلة للبنك"], ["endorsed", "مجيّرة"], ["returned", "راجعة من البنك"], ["bounced", "راجعة على أصحابها"], ["cleared", "محصّلة"]];
const OUT_VIEWS: [string, string][] = [["all", "الكل"], ["issued", "بانتظار الصرف"], ["due", "مستحقة اليوم أو قبل"], ["cleared", "مصروفة"], ["bounced", "راجعة"]];

type Row = { holder_name: string | null; id: string; no: number; dir: string; cheque_no: string | null; bank: string | null; due_date: string | null; amount: number; status: string; received_on: string; party: { id: string; name: string } | null; holder: { id: string; name: string } | null };

/** محفظة الشيكات: الواردة والصادرة، وكل حركة عليها (تحويل، تحصيل، تجيير، إرجاع، راجع، تغيير استحقاق) بسند قيد تلقائي. */
export default async function Cheques({ searchParams }: { searchParams: Promise<{ d?: string; v?: string; q?: string }> }) {
  const me = await requireModule("fin");
  const sp = await searchParams;
  const ed = canEdit(me, "fin");
  const dir = sp.d === "out" ? "out" : "in";
  const views = dir === "in" ? IN_VIEWS : OUT_VIEWS;
  const v = views.some(([k]) => k === sp.v) ? sp.v! : "all";
  const t = today();
  const sb = await db();
  let q = sb.from("kh_cheques").select("id, no, dir, cheque_no, bank, due_date, amount, status, received_on, holder_name, party:kh_accounts!kh_cheques_party_account_id_fkey(id, name), holder:kh_accounts!kh_cheques_holder_account_id_fkey(id, name)").eq("dir", dir).order("due_date", { ascending: true, nullsFirst: false }).limit(2000);
  if (v === "due") q = q.in("status", dir === "in" ? ["portfolio", "deposited"] : ["issued"]).lte("due_date", t);
  else if (v !== "all") q = q.eq("status", v);
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`cheque_no.ilike.%${s}%,bank.ilike.%${s}%`); }
  const [{ data }, all] = await Promise.all([q, loadAccounts()]);
  let rows = (data ?? []) as unknown as Row[];
  if (sp.q) { const s = sp.q.trim(); const { data: byParty } = await sb.from("kh_cheques").select("id, no, dir, cheque_no, bank, due_date, amount, status, received_on, holder_name, party:kh_accounts!kh_cheques_party_account_id_fkey!inner(id, name), holder:kh_accounts!kh_cheques_holder_account_id_fkey(id, name)").eq("dir", dir).ilike("party.name", `%${s.replace(/[%,()]/g, "")}%`).limit(500); (byParty ?? []).forEach((r) => { if (!rows.some((x) => x.id === r.id)) rows.push(r as unknown as Row); }); }
  if (v !== "all" && v !== "due") rows = rows.filter((r) => r.status === v);
  const boxes = ["bank", "cash"].map((k) => accBySys(all, k)).filter(Boolean).map((a) => ({ id: a!.id, label: a!.name }));
  // التجيير غالباً لمورد: الموردين أول القائمة
  const parties = accOptions(all).sort((a, b) => (a.sub === "مورد" ? 0 : 1) - (b.sub === "مورد" ? 0 : 1));
  const Mv = ({ id, kind, label, cls, children, confirm }: { id: string; kind: string; label: string; cls?: string; children?: React.ReactNode; confirm?: string }) => (
    <form action={chequeMoveForm} title={confirm}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value={kind} />{children}
      <button className={`btn sm ${cls ?? ""}`}>{label}</button>
    </form>
  );
  return (
    <>
      <PageHead title="الشيكات" sub={dir === "in" ? "الشيكات الواردة: بالمحفظة ← تحويل للبنك ← تحصيل، أو تجيير لمورد، أو راجع. كل حركة بتعمل سند قيد لحالها، وبتقدر تغيّر موعد الاستحقاق." : "الشيكات الصادرة من عنا (من سندات الصرف): بانتظار الصرف ← مصروف من البنك، أو راجع. كل حركة بسند قيد تلقائي."} />
      <datalist id="chq-parties">{parties.map((p) => <option key={p.id} value={p.label} />)}</datalist>
      <SubNav items={[
        { href: "/finance/cheques?d=in", label: "📥 الشيكات الواردة", on: dir === "in" },
        { href: "/finance/cheques?d=out", label: "📤 الشيكات الصادرة", on: dir === "out" },
        ...(ed ? [{ href: "/finance/vouchers?v=new-receipt", label: "＋ سند قبض بشيكات", on: false, add: true }, { href: "/finance/vouchers?v=new-payment", label: "＋ سند صرف بشيكات", on: false, add: true }] : []),
      ]} />
      <div className="card">
        <div className="fl" style={{ gap: 6 }}>{views.map(([k, l]) => <Link key={k} href={`/finance/cheques?d=${dir}&v=${k}`} className={`pill${v === k ? " on" : ""}`}>{l}</Link>)}</div>
        <form method="get" className="filters">
          <input type="hidden" name="d" value={dir} /><input type="hidden" name="v" value={v} />
          <label className="fld" style={{ flex: 1, maxWidth: 380 }}>بحث<input className="inp" name="q" defaultValue={sp.q} placeholder="رقم الشيك، البنك، أو اسم الزبون/المورد" /></label>
        </form>
      </div>
      {rows.length === 0 ? <div className="card"><Empty>ما في شيكات</Empty></div> : (
        <div className="osheet-wrap">
          <div className="rowb osheet-head"><b>{rows.length} شيك</b><span className="sub">حرّك الجدول لليسار من الشريط تحت — رقم الشيك بيضل ظاهر</span></div>
          <HScroll className="osheet"><table className="xl">
            <thead><tr><th>رقم الشيك</th><th>البنك</th><th>{dir === "in" ? "من" : "لـ"}</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th>{ed ? <th>الحركات</th> : null}<th></th></tr></thead>
            <tbody>{rows.map((c) => {
              const due = c.due_date && c.due_date <= t && ["portfolio", "deposited", "issued"].includes(c.status);
              const st = CHQ_STATUS[c.status];
              return (
                <tr key={c.id}>
                  <td className="num"><b>{c.cheque_no ?? "—"}</b></td><td>{c.bank ?? "—"}</td>
                  <td>{c.party?.name ?? "—"}{c.status === "endorsed" ? <div className="sub">مجيّر لـ: {c.holder_name ?? c.holder?.name ?? "—"}</div> : null}</td>
                  <td><b><Money v={c.amount} /></b></td>
                  <td className={`num${due ? " late" : ""}`}>{dshow(c.due_date)}{due ? " ⚠" : ""}</td>
                  <td><Tag tone={st?.tone ?? "mu"}>{st?.label ?? c.status}</Tag></td>
                  {ed ? <td><div className="chq-acts">
                    {c.dir === "in" ? <>
                      {c.status === "portfolio" ? <Mv id={c.id} kind="deposit" label="تحويل للبنك" /> : null}
                      {c.status === "portfolio" || c.status === "deposited" ? <Mv id={c.id} kind="clear" label="تحصيل" cls="pri"><select name="account" className="sel" style={{ height: 30, width: 100 }}>{boxes.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></Mv> : null}
                      {c.status === "portfolio" || c.status === "returned" ? <Mv id={c.id} kind="endorse" label="تجيير"><input name="holder" list="chq-parties" className="inp" required placeholder="لمين؟ (اختار أو اكتب أي اسم)" style={{ height: 30, width: 200 }} /></Mv> : null}
                      {c.status === "deposited" ? <><Mv id={c.id} kind="undeposit" label="إرجاع من التحويل" /><Mv id={c.id} kind="bank_return" label="راجع من البنك" cls="dng" /></> : null}
                      {c.status === "endorsed" ? <Mv id={c.id} kind="unendorse" label="إرجاع المجيّر" /> : null}
                      {["portfolio", "returned", "endorsed", "deposited"].includes(c.status) ? <Mv id={c.id} kind="bounce" label="شيك راجع" cls="dng" /> : null}
                    </> : <>
                      {c.status === "issued" ? <><Mv id={c.id} kind="clear" label="صُرف من البنك" cls="pri"><select name="account" className="sel" style={{ height: 30, width: 100 }}>{boxes.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></Mv><Mv id={c.id} kind="bounce" label="راجع" cls="dng" /></> : null}
                    </>}
                    {["portfolio", "deposited", "returned", "issued", "endorsed"].includes(c.status) ? <Mv id={c.id} kind="due" label="تغيير الاستحقاق"><input type="date" name="due" className="inp" required style={{ height: 30, width: 135 }} defaultValue={c.due_date ?? ""} /></Mv> : null}
                  </div></td> : null}
                  <td><Link href={`/finance/cheques/${c.id}`} className="btn sm">الحركات</Link></td>
                </tr>
              );
            })}</tbody>
            <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={3}>المجموع ({rows.length} شيك)</td><td><Money v={rows.reduce((a, r) => a + Number(r.amount), 0)} /></td><td colSpan={ed ? 4 : 3}></td></tr></tfoot>
          </table></HScroll>
        </div>
      )}
    </>
  );
}
