import Link from "next/link";
import { CHEQUE_STATUS, PRIORITY, stageOf, TICKET_STATUS, TRIP_STATUS, VAL_LABEL, VAL_TONE } from "@/lib/meta";
import { money } from "@/lib/format";

export const Tag = ({ tone, children }: { tone: string; children: React.ReactNode }) => <span className={`tag t-${tone}`}>{children}</span>;
export const StageTag = ({ stage }: { stage: string }) => { const s = stageOf(stage); return <Tag tone={s.tone}>{s.label}</Tag>; };
export const ValTag = ({ v }: { v: string }) => <Tag tone={VAL_TONE[v] ?? "mu"}>{VAL_LABEL[v] ?? v}</Tag>;
export const PrioTag = ({ p }: { p: string }) => <Tag tone={PRIORITY[p]?.tone ?? "mu"}>{PRIORITY[p]?.label ?? p}</Tag>;
export const TicketTag = ({ s }: { s: string }) => <Tag tone={TICKET_STATUS[s]?.tone ?? "mu"}>{TICKET_STATUS[s]?.label ?? s}</Tag>;
export const ChequeTag = ({ s }: { s: string }) => <Tag tone={CHEQUE_STATUS[s]?.tone ?? "mu"}>{CHEQUE_STATUS[s]?.label ?? s}</Tag>;
export const TripTag = ({ s }: { s: string }) => <Tag tone={TRIP_STATUS[s]?.tone ?? "mu"}>{TRIP_STATUS[s]?.label ?? s}</Tag>;
export const Money = ({ v, className }: { v: number | string | null | undefined; className?: string }) => <span className={`num ${className ?? ""}`}>{money(v)}</span>;
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="ph">
      <div><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>
      {children ? <div className="acts">{children}</div> : null}
    </div>
  );
}

export function Kpi({ label, value, hint, href, alert }: { label: string; value: React.ReactNode; hint?: string; href?: string; alert?: boolean }) {
  const inner = (<><span>{label}</span><b>{value}</b>{hint ? <small>{hint}</small> : null}</>);
  return href ? <Link href={href} className={`kpi${alert ? " alert" : ""}`}>{inner}</Link> : <div className={`kpi${alert ? " alert" : ""}`}>{inner}</div>;
}

export function Opts({ list, empty }: { list: [string, string][]; empty?: string }) {
  return (<>{empty != null ? <option value="">{empty}</option> : null}{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</>);
}

/** Inner horizontal navigation for a page's options (lists, filters, «＋ جديد»). */
export function SubNav({ items }: { items: { href: string; label: React.ReactNode; on?: boolean; add?: boolean }[] }) {
  return (
    <nav className="subnav noprint">
      {items.map((it) => (
        <Link key={it.href} href={it.href} className={`${it.on ? "on" : ""}${it.add ? " add" : ""}`} aria-current={it.on ? "page" : undefined}>{it.label}</Link>
      ))}
    </nav>
  );
}

/** Label/value rows for a record's details page. */
export function InfoList({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl className="info">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? "—"}</dd></div>)}</dl>;
}
