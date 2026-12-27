"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * فلاتر بدون زر «تصفية»: أي نموذج بحث/فلترة (form method="get") بيطبّق لحاله —
 * القوائم والتواريخ والخيارات فوراً، والكتابة بعد ما توقف ثانية تقريباً. الصفحة ما بتعيد التحميل كاملة.
 */
export function AutoFilter() {
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const go = (f: HTMLFormElement) => {
      clearTimeout(t);
      const qs = new URLSearchParams();
      new FormData(f).forEach((v, k) => { if (typeof v === "string" && v !== "") qs.append(k, v); });
      const base = f.getAttribute("action") || location.pathname;
      router.replace(`${base}${qs.toString() ? `?${qs}` : ""}`, { scroll: false });
    };
    const form = (e: Event) => { const el = e.target as HTMLElement | null; const f = el?.closest?.("form"); return f && (f.getAttribute("method") ?? "").toLowerCase() === "get" && !f.hasAttribute("data-manual") ? (f as HTMLFormElement) : null; };
    const isText = (el: Element) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ["text", "search", "tel", "email", "number", ""].includes(el.type));
    const onInput = (e: Event) => {
      const f = form(e); if (!f) return;
      const el = e.target as Element;
      clearTimeout(t);
      if (isText(el)) t = setTimeout(() => go(f), 700);
    };
    const onChange = (e: Event) => { const f = form(e); if (f && !isText(e.target as Element)) go(f); };
    const onSubmit = (e: Event) => { const f = form(e); if (f) { e.preventDefault(); go(f); } };
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("submit", onSubmit, true);
    return () => { clearTimeout(t); document.removeEventListener("input", onInput, true); document.removeEventListener("change", onChange, true); document.removeEventListener("submit", onSubmit, true); };
  }, [router, path]);
  return null;
}
