"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const Ico = ({ d }: { d: string }) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** Right-hand sidebar links (one per module the role can open). */
export function SideNav({ items }: { items: { href: string; label: string; icon: string; count?: number }[] }) {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="القائمة الرئيسية">
      <small>القائمة الرئيسية</small>
      {items.map((n) => {
        const on = path === n.href || path.startsWith(n.href + "/");
        return (
          <Link key={n.href} href={n.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}
            onClick={() => { const t = document.getElementById("menu-tg") as HTMLInputElement | null; if (t) t.checked = false; }}>
            <Ico d={n.icon} />{n.label}{n.count ? <span className="cnt">{n.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Top bar of a module: its title and the internal categories as tabs — only the chosen one is shown. */
export function ModuleTop({ title, tabs }: { title: string; tabs: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  const active = [...tabs].sort((a, b) => b.href.length - a.href.length).find((t) => (t.exact ? path === t.href : path === t.href || path.startsWith(t.href + "/")));
  return (
    <div className="topbar noprint">
      <div className="ttl">{title}</div>
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} role="tab" aria-selected={active?.href === t.href} className={active?.href === t.href ? "on" : ""}>{t.label}</Link>
        ))}
      </div>
    </div>
  );
}

/** Top tabs driven by a query parameter (e.g. /support?v=open). */
export function QueryTop({ title, base, param, def, tabs, canNew, links = [] }: { title: string; base: string; param: string; def: string; tabs: [string, string][]; canNew?: string; links?: { href: string; label: string }[] }) {
  const path = usePathname();
  const sp = useSearchParams();
  const cur = path === base ? (sp.get(param) ?? (sp.get("order") || sp.get("customer") ? "new" : def)) : "";
  const all: [string, string][] = canNew ? [...tabs, ["new", canNew]] : tabs;
  return (
    <div className="topbar noprint">
      <div className="ttl">{title}</div>
      <div className="tabs" role="tablist">
        {links.map((x) => <Link key={x.href} href={x.href} role="tab" aria-selected={path === x.href} className={path === x.href ? "on" : ""}>{x.label}</Link>)}
        {all.map(([k, l]) => (
          <Link key={k} href={`${base}?${param}=${k}`} role="tab" aria-selected={cur === k} className={cur === k ? "on" : ""}>{l}</Link>
        ))}
      </div>
    </div>
  );
}
