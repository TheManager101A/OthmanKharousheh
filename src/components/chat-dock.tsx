"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chatEdit, chatSend, chatState, type ChatState } from "@/app/(app)/messages/actions";
import { roleLabel } from "@/lib/meta";

const tm = (iso: string) => new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** الشات الداخلي: زر عائم على كل الشاشات، بيفتح لوحة على طرف الشاشة. */
export function ChatDock({ initialUnread }: { initialUnread: number }) {
  const [open, setOpen] = useState(false);
  const [conv, setConv] = useState<string | null>(null);
  const [st, setSt] = useState<ChatState | null>(null);
  const [unread, setUnread] = useState(initialUnread);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const load = useCallback(async (c: string | null) => {
    const s = await chatState(c);
    if (!s) return;
    setSt(s); setUnread(s.unread);
  }, []);

  // تحديث دوري: كل 5 ثواني والنافذة مفتوحة، وكل 25 ثانية وهي مسكّرة (للإشارة)
  useEffect(() => {
    if (open) load(conv);
    const t = setInterval(() => { if (document.visibilityState === "visible") load(open ? conv : null); }, open ? 5000 : 25000);
    return () => clearInterval(t);
  }, [open, conv, load]);

  useEffect(() => {
    const n = st?.msgs.length ?? 0;
    if (n !== lastCount.current && body.current) body.current.scrollTop = body.current.scrollHeight;
    lastCount.current = n;
  }, [st?.msgs.length, conv]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const send = async () => {
    if (!conv || !text.trim() || busy) return;
    setBusy(true); setErr("");
    const r = edit ? await chatEdit(edit, text) : await chatSend(conv, text);
    setBusy(false);
    if (r.error) { setErr(r.error); return; }
    setText(""); setEdit(null); load(conv);
  };
  const startEdit = (id: string, b: string) => { setEdit(id); setText(b); setErr(""); };
  const cancelEdit = () => { setEdit(null); setText(""); };

  const name = (id: string) => st?.staff.find((s) => s.id === id)?.name ?? "موظف";
  const cur = st?.convs.find((c) => c.id === conv);
  const others = (st?.staff.length ?? 1) - 1;

  return (
    <div className="noprint">
      <button type="button" className="cd-fab" onClick={() => setOpen((o) => !o)} aria-label="الشات الداخلي" title="الشات الداخلي">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H8l-4 4V5z" /><path d="M8 9h8M8 12h5" /></svg>
        {unread > 0 ? <span className="cd-badge">{unread > 99 ? "99+" : unread}</span> : null}
      </button>
      {open ? <div className="cd-scrim" onClick={() => setOpen(false)} /> : null}
      <aside className={`cd-panel${open ? " on" : ""}`} aria-hidden={!open}>
        <header className="cd-head">
          {conv ? <button type="button" className="cd-ic" onClick={() => { setConv(null); cancelEdit(); }} aria-label="رجوع">→</button> : null}
          <div className="cd-ttl">
            <b>{conv ? cur?.label ?? "" : "الشات الداخلي"}</b>
            <small>{conv ? (conv === "all" ? `بتوصل لكل الموظفين (${others + 1})` : roleLabel(cur?.sub ?? "")) : unread ? `${unread} رسالة جديدة` : "راسل أي موظف أو الكل"}</small>
          </div>
          <button type="button" className="cd-ic" onClick={() => setOpen(false)} aria-label="إغلاق">✕</button>
        </header>

        {!conv ? (
          <div className="cd-list">
            <input className="inp cd-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر على موظف…" />
            {!st ? <div className="cd-empty">لحظة…</div> : st.convs.filter((c) => !q || c.label.includes(q)).map((c) => (
              <button type="button" key={c.id} className={`cd-item${c.unread ? " un" : ""}`} onClick={() => { setConv(c.id); load(c.id); }}>
                <span className="cd-av">{c.id === "all" ? "📢" : c.label.trim().charAt(0)}</span>
                <span className="cd-it">
                  <b>{c.label}</b>
                  <small>{c.lastBody ? c.lastBody.slice(0, 60) : c.id === "all" ? "كل الموظفين" : roleLabel(c.sub)}</small>
                </span>
                <span className="cd-side">{c.last ? <small className="num">{tm(c.last)}</small> : null}{c.unread ? <span className="cd-n">{c.unread}</span> : null}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="cd-body" ref={body}>
              {!st ? <div className="cd-empty">لحظة…</div> : st.msgs.length === 0 ? <div className="cd-empty">ما في رسائل لسا — ابدأ المحادثة</div> : st.msgs.map((m) => {
                const mine = m.from_id === st.me;
                const notSeen = m.to_id === null ? st.staff.filter((s) => s.id !== m.from_id && !m.seen.some((x) => x.id === s.id)) : [];
                return (
                  <div key={m.id} className={`bubble${mine ? " me" : ""}`}>
                    {!mine && m.to_id === null ? <b className="who">{name(m.from_id)}</b> : null}
                    <div style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>
                    <div className="meta">
                      <span className="num">{tm(m.created_at)}</span>
                      {m.edited_at ? <span className="cd-ed" title={`عُدّلت ${tm(m.edited_at)}`}>مُعدّلة</span> : null}
                      {mine ? <button type="button" className="cd-edbtn" onClick={() => startEdit(m.id, m.body)} title="تعديل الرسالة">✎ تعديل</button> : null}
                      {mine || st.isGm ? (m.to_id === null
                        ? <details><summary>شافها {m.seen.length} من {m.seen.length + notSeen.length}</summary>
                            <div>{m.seen.map((x) => <span key={x.id} className="tag t-ok">✓ {name(x.id)}</span>)}{notSeen.map((s) => <span key={s.id} className="tag t-mu">لسا: {s.name}</span>)}</div></details>
                        : <span className={m.seen.length ? "cd-seen" : ""}>{m.seen.length ? `✓✓ شافها ${tm(m.seen[0].at)}` : "✓ لسا ما شافها"}</span>) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="cd-compose">
              {err ? <small className="cd-err">{err}</small> : null}
              {edit ? <div className="cd-editing"><span>✎ عم تعدّل رسالة</span><button type="button" className="linkbtn" onClick={cancelEdit}>إلغاء</button></div> : null}
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={conv === "all" ? "رسالة لكل الموظفين…" : "اكتب رسالة…"}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } if (e.key === "Escape" && edit) { e.stopPropagation(); cancelEdit(); } }} />
              <button type="button" className="btn gold" onClick={send} disabled={busy || !text.trim()}>{busy ? "…" : edit ? "حفظ" : "إرسال"}</button>
            </div>
          </>
        )}
        <a href="/messages" className="cd-all">فتح كل الرسائل والبحث ←</a>
      </aside>
    </div>
  );
}
