"use client";

import { useEffect } from "react";
import { HE } from "@/lib/he";

const AR = /[\u0600-\u06FF]/;
const KEYS = Object.keys(HE).filter((k) => k.length >= 3).sort((a, b) => b.length - a.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// عبارات معروفة جوّا نص أطول — بشرط ما تكون لازقة بحرف عربي
const PHRASE = new RegExp(`(?<![\\u0621-\\u064A])(${KEYS.map(esc).join("|")})(?![\\u0621-\\u064A])`, "g");

function tr(src: string): string {
  const t = src.trim();
  if (!t || !AR.test(t)) return src;
  const hit = HE[t];
  if (hit) return src.replace(t, hit);
  // رموز/أرقام بالأول والآخر
  const m = t.match(/^([^\u0600-\u06FF]*)(.*?)([^\u0600-\u06FF]*)$/s);
  if (m && HE[m[2]]) return src.replace(t, m[1] + HE[m[2]] + m[3]);
  return src.replace(PHRASE, (w) => HE[w] ?? w);
}

const done = new WeakMap<Node, string>();

function walk(root: Node) {
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n: Node | null = it.currentNode;
  while (n) {
    if (n.nodeType === 3) {
      const p = n.parentElement;
      if (p && !p.closest("script,style,textarea,[contenteditable],[data-no-tr]")) {
        const v = n.nodeValue ?? "";
        if (done.get(n) !== v && AR.test(v)) { const o = tr(v); done.set(n, o); if (o !== v) n.nodeValue = o; }
      }
    } else if (n.nodeType === 1) {
      const e = n as HTMLElement;
      for (const a of ["placeholder", "title", "aria-label"]) {
        const v = e.getAttribute(a);
        if (v && AR.test(v)) { const o = tr(v); if (o !== v) e.setAttribute(a, o); }
      }
      if (e instanceof HTMLInputElement && (e.type === "submit" || e.type === "button") && AR.test(e.value)) e.value = tr(e.value);
    }
    n = it.nextNode();
  }
}

/** الترجمة للعبرية: بتشتغل لما تكون اللغة المختارة عبرية، وبتترجم أي نص بينضاف للصفحة. */
export function Translator({ lang }: { lang: string }) {
  useEffect(() => {
    if (lang !== "he") return;
    document.documentElement.lang = "he";
    walk(document.body);
    let q = false;
    const ob = new MutationObserver((ms) => {
      if (q) return;
      q = true;
      requestAnimationFrame(() => { q = false; ob.disconnect(); for (const m of ms) m.target && walk(m.target); walk(document.body); ob.observe(document.body, { subtree: true, childList: true, characterData: true }); });
    });
    ob.observe(document.body, { subtree: true, childList: true, characterData: true });
    return () => ob.disconnect();
  }, [lang]);
  return null;
}

/** زر تبديل اللغة (عربي / עברית). */
export function LangSwitch({ lang }: { lang: string }) {
  const set = (l: string) => { document.cookie = `kh_lang=${l}; path=/; max-age=31536000; samesite=lax`; location.reload(); };
  return (
    <div className="lang-sw" data-no-tr>
      <button type="button" className={lang !== "he" ? "on" : ""} onClick={() => set("ar")}>العربية</button>
      <button type="button" className={lang === "he" ? "on" : ""} onClick={() => set("he")}>עברית</button>
    </div>
  );
}
