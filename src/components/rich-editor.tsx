"use client";

import { useEffect, useRef, useState } from "react";

const COLORS = ["#1e1611", "#a33a3a", "#2f5f8a", "#2f7d5b", "#9a6a15", "#5b3f8f", "#b8893f"];

/** Word-like editor: bold/italic/underline, size, colours, highlight, lists, alignment, headings, tables, undo. Saves HTML into a hidden field. */
export function RichEditor({ name, initial, placeholder, minHeight = 160 }: { name: string; initial?: string | null; placeholder?: string; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(initial ?? "");
  useEffect(() => { if (ref.current && initial) ref.current.innerHTML = initial; }, [initial]);
  const sync = () => setHtml(ref.current?.innerHTML ?? "");
  const cmd = (c: string, v?: string) => { ref.current?.focus(); document.execCommand("styleWithCSS", false, "true"); document.execCommand(c, false, v); sync(); };
  const table = () => {
    const rows = Number(prompt("عدد الصفوف", "3")) || 0, cols = Number(prompt("عدد الأعمدة", "3")) || 0;
    if (!rows || !cols || rows > 30 || cols > 10) return;
    const td = '<td style="border:1px solid #b8a68c;padding:4px;min-width:40px">&nbsp;</td>';
    cmd("insertHTML", `<table style="border-collapse:collapse;width:100%"><tbody>${`<tr>${td.repeat(cols)}</tr>`.repeat(rows)}</tbody></table><p></p>`);
  };
  const B = ({ c, v, t, title }: { c: string; v?: string; t: React.ReactNode; title: string }) => (
    <button type="button" className="rt-b" title={title} onMouseDown={(e) => { e.preventDefault(); cmd(c, v); }}>{t}</button>
  );
  return (
    <div className="rt">
      <div className="rt-bar">
        <B c="bold" t={<b>B</b>} title="غامق" />
        <B c="italic" t={<i>I</i>} title="مائل" />
        <B c="underline" t={<u>U</u>} title="تحته خط" />
        <B c="strikeThrough" t={<s>S</s>} title="يتوسطه خط" />
        <span className="rt-sep" />
        <select className="rt-s" title="حجم الخط" defaultValue="" onChange={(e) => { if (e.target.value) cmd("fontSize", e.target.value); e.target.value = ""; }}>
          <option value="">الحجم</option><option value="2">صغير</option><option value="3">عادي</option><option value="4">متوسط</option><option value="5">كبير</option><option value="6">كبير جداً</option>
        </select>
        <select className="rt-s" title="نوع الفقرة" defaultValue="" onChange={(e) => { if (e.target.value) cmd("formatBlock", e.target.value); e.target.value = ""; }}>
          <option value="">فقرة</option><option value="h2">عنوان</option><option value="h3">عنوان فرعي</option><option value="p">نص عادي</option>
        </select>
        <span className="rt-sep" />
        {COLORS.map((c) => <button key={c} type="button" className="rt-c" title="لون الخط" style={{ background: c }} onMouseDown={(e) => { e.preventDefault(); cmd("foreColor", c); }} />)}
        <button type="button" className="rt-b" title="تظليل" onMouseDown={(e) => { e.preventDefault(); cmd("hiliteColor", "#fff1a8"); }}><span style={{ background: "#fff1a8", padding: "0 3px" }}>ab</span></button>
        <span className="rt-sep" />
        <B c="insertUnorderedList" t="• قائمة" title="قائمة نقطية" />
        <B c="insertOrderedList" t="1. قائمة" title="قائمة مرقمة" />
        <B c="justifyRight" t="⇥" title="محاذاة لليمين" />
        <B c="justifyCenter" t="≡" title="توسيط" />
        <B c="justifyLeft" t="⇤" title="محاذاة لليسار" />
        <button type="button" className="rt-b" title="إدراج جدول" onMouseDown={(e) => { e.preventDefault(); table(); }}>▦ جدول</button>
        <B c="insertHorizontalRule" t="―" title="خط فاصل" />
        <span className="rt-sep" />
        <B c="undo" t="↶" title="تراجع" />
        <B c="redo" t="↷" title="إعادة" />
        <B c="removeFormat" t="⌫ التنسيق" title="إزالة التنسيق" />
      </div>
      <div ref={ref} className="rt-area" contentEditable suppressContentEditableWarning dir="rtl" data-ph={placeholder}
        style={{ minHeight }} onInput={sync} onBlur={sync} />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
