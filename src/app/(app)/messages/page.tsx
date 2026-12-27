import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/forms";
import { Empty, PageHead, Tag } from "@/components/ui";
import { getMe } from "@/lib/auth";
import { staffDirectory } from "@/lib/data";
import { dtshow } from "@/lib/format";
import { roleLabel } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { sendMessage } from "./actions";

type Msg = { id: string; from_id: string; to_id: string | null; body: string; created_at: string; edited_at: string | null };

/** الرسائل الداخلية بين الموظفين: محادثة مع كل موظف، وقناة «الكل»، مع مين شاف كل رسالة. */
export default async function Messages({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }) {
  const me = await getMe();
  if (!me) redirect("/login");
  const sp = await searchParams;
  const sb = await db();
  const staff = (await staffDirectory()).filter((s) => s.id !== me.id);
  const conv = sp.c === "all" || staff.some((s) => s.id === sp.c) ? sp.c! : "all";
  const [{ data: all }, { data: reads }] = await Promise.all([
    sb.from("kh_messages").select("id, from_id, to_id, body, created_at, edited_at").order("created_at", { ascending: true }).limit(3000),
    sb.from("kh_message_reads").select("message_id, staff_id, read_at"),
  ]);
  const msgs = (all ?? []) as Msg[];
  const readBy = new Map<string, { staff_id: string; read_at: string }[]>();
  (reads ?? []).forEach((r) => readBy.set(r.message_id, [...(readBy.get(r.message_id) ?? []), r]));
  const mine = (m: Msg) => m.from_id === me.id;
  const inConv = (m: Msg, c: string) => (c === "all" ? m.to_id === null : (m.from_id === me.id && m.to_id === c) || (m.from_id === c && m.to_id === me.id));
  const unreadIn = (c: string) => msgs.filter((m) => inConv(m, c) && !mine(m) && !(readBy.get(m.id) ?? []).some((r) => r.staff_id === me.id)).length;
  const list = msgs.filter((m) => inConv(m, conv));
  // علّم رسائل المحادثة المفتوحة إنها انقرأت
  const toMark = list.filter((m) => !mine(m) && !(readBy.get(m.id) ?? []).some((r) => r.staff_id === me.id));
  if (toMark.length) await sb.from("kh_message_reads").insert(toMark.map((m) => ({ message_id: m.id, staff_id: me.id })));
  const name = (id: string) => (id === me.id ? "أنا" : staff.find((s) => s.id === id)?.full_name ?? "موظف");
  const q = (sp.q ?? "").trim();
  const found = q ? msgs.filter((m) => m.body.includes(q)).slice(-50).reverse() : [];
  const last = (c: string) => [...msgs].reverse().find((m) => inConv(m, c));
  const convs = [{ id: "all", label: "📢 رسالة للكل", sub: "كل الموظفين" }, ...staff.map((s) => ({ id: s.id, label: s.full_name, sub: roleLabel(s.role) }))]
    .sort((a, b) => (a.id === "all" ? -1 : b.id === "all" ? 1 : (last(b.id)?.created_at ?? "").localeCompare(last(a.id)?.created_at ?? "")));
  const title = conv === "all" ? "📢 رسالة للكل" : name(conv);
  return (
    <>
      <div className="topbar noprint"><div className="ttl">الرسائل الداخلية</div></div>
      <div className="page">
        <PageHead title="الرسائل الداخلية" sub="راسل موظف معيّن أو كل الموظفين. تحت كل رسالة بتبيّن مين شافها ومين لسا." />
        <form method="get" className="filters card" style={{ padding: 12 }}>
          <input type="hidden" name="c" value={conv} />
          <label className="fld" style={{ flex: 1 }}>بحث بالرسائل<input className="inp" name="q" defaultValue={q} placeholder="رقم طلبية، رقم تلفون، أو كلمة من المشكلة" /></label>
          <button className="btn">بحث</button>
          {q ? <Link href={`/messages?c=${conv}`} className="btn">مسح</Link> : null}
        </form>
        {q ? (
          <div className="card"><h2>نتائج البحث ({found.length})</h2>
            {found.length === 0 ? <Empty>ما في رسائل فيها «{q}»</Empty> : found.map((m) => (
              <Link key={m.id} href={`/messages?c=${m.to_id === null ? "all" : mine(m) ? m.to_id : m.from_id}`} className="msg-hit">
                <span className="sub">{name(m.from_id)} → {m.to_id === null ? "الكل" : name(m.to_id)} · {dtshow(m.created_at)}</span><span>{m.body}</span>
              </Link>
            ))}
          </div>
        ) : null}
        <div className="chat">
          <aside className="chat-list">
            {convs.map((c) => {
              const u = unreadIn(c.id);
              return (
                <Link key={c.id} href={`/messages?c=${c.id}`} className={`chat-item${c.id === conv ? " on" : ""}`}>
                  <span><b>{c.label}</b><small>{c.sub}</small></span>{u ? <span className="badge">{u}</span> : null}
                </Link>
              );
            })}
          </aside>
          <section className="chat-main">
            <div className="chat-head"><b>{title}</b>{conv === "all" ? <span className="sub">بتوصل لكل الموظفين ({staff.length + 1})</span> : null}</div>
            <div className="chat-body">
              {list.length === 0 ? <Empty>ما في رسائل لسا — ابدأ المحادثة تحت</Empty> : list.map((m) => {
                const r = readBy.get(m.id) ?? [];
                const seen = r.filter((x) => x.staff_id !== m.from_id);
                const notSeen = m.to_id === null ? [...staff, { id: me.id, full_name: "أنا", role: "" }].filter((s) => s.id !== m.from_id && !seen.some((x) => x.staff_id === s.id)) : [];
                return (
                  <div key={m.id} className={`bubble${mine(m) ? " me" : ""}`}>
                    {!mine(m) && m.to_id === null ? <b className="who">{name(m.from_id)}</b> : null}
                    <div style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>
                    <div className="meta">
                      <span className="num">{dtshow(m.created_at)}</span>
                      {m.edited_at ? <span className="cd-ed">مُعدّلة</span> : null}
                      {mine(m) || me.role === "gm" ? (m.to_id === null
                        ? <details><summary>شافها {seen.length} من {seen.length + notSeen.length}</summary>
                            <div>{seen.map((x) => <Tag key={x.staff_id} tone="ok">✓ {name(x.staff_id)}</Tag>)} {notSeen.map((s) => <Tag key={s.id} tone="mu">لسا: {s.full_name}</Tag>)}</div></details>
                        : <span>{seen.length ? `✓✓ شافها ${dtshow(seen[0].read_at)}` : "✓ لسا ما شافها"}</span>) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <ActionForm action={sendMessage} resetOnOk>
              <input type="hidden" name="to" value={conv} />
              <div className="chat-compose"><textarea name="body" required placeholder={conv === "all" ? "رسالة لكل الموظفين…" : `رسالة لـ ${title}…`} /><Submit>إرسال</Submit></div>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}
