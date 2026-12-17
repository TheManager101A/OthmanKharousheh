import Link from "next/link";
import { ConfirmButton } from "@/components/forms";
import { PageHead, SubNav } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { DEFAULT_PERMS, LEVELS, MODULE_HINTS, MODULES, ROLES, type Level } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { resetPerms, setPerm } from "../actions";

const LEVEL_KEYS: Level[] = ["n", "v", "e", "m"];
const LEVEL_TEXT: Record<Level, string> = { n: "مخفي", v: "عرض", e: "تعديل", m: "اعتماد" };
const LEVEL_HELP: Record<Level, string> = { n: "القسم ما بيظهر", v: "بيشوف بس", e: "بيضيف ويعدّل", m: "كمان بيحذف ويعتمد" };

/** الصلاحيات: دور واحد بكل مرة، كل قسم بسطر مع شرحه ومستواه. */
export default async function Perms({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const me = await requireModule("settings");
  const ap = canAppr(me, "settings");
  const sp = await searchParams;
  const role = ROLES.find((x) => x.key === sp.r) ?? ROLES.find((x) => x.key !== "gm")!;
  const sb = await db();
  const { data } = await sb.from("kh_role_perms").select("role, module, level");
  const lv = (r: string, m: string): Level => (r === "gm" ? "m" : ((data?.find((x) => x.role === r && x.module === m)?.level ?? "n") as Level));
  const locked = role.key === "gm" || !ap;
  const sugg = role.key === "gm" ? null : DEFAULT_PERMS[role.key as keyof typeof DEFAULT_PERMS] ?? {};
  const visible = MODULES.filter((m) => lv(role.key, m.key) !== "n").length;
  return (
    <>
      <PageHead title="الصلاحيات" sub="اختار الدور من الشريط، وحدّد لكل قسم شو بيقدر يعمل فيه. التغيير بينحفظ أول ما تكبس، ومطبّق بقاعدة البيانات مش بس بالواجهة.">
        {ap ? (
          <form action={resetPerms}>
            <input type="hidden" name="confirm" value="yes" />
            <ConfirmButton className="btn" message="إرجاع كل الأدوار للصلاحيات المقترحة؟ أي تعديل يدوي رح يتغيّر.">↺ الصلاحيات المقترحة لكل الأدوار</ConfirmButton>
          </form>
        ) : null}
      </PageHead>
      <SubNav items={ROLES.map((r) => ({ href: `/settings/perms?r=${r.key}`, label: r.label, on: r.key === role.key }))} />
      <div className="card">
        <div className="rowb">
          <h2>{role.label}</h2>
          <span className="sub">{role.key === "gm" ? "المدير العام ثابت على اعتماد كامل بكل الأقسام" : `بيشوف ${visible} من ${MODULES.length} أقسام`}</span>
        </div>
        <div className="tw"><table className="perm">
          <thead><tr><th style={{ width: 190 }}>القسم</th><th>شو بيشمل</th><th style={{ width: 340 }}>الصلاحية</th></tr></thead>
          <tbody>{MODULES.map((m) => {
            const cur = lv(role.key, m.key);
            const s = sugg ? (sugg[m.key] ?? "n") : null;
            return (
              <tr key={m.key} className={cur === "n" ? "off" : ""}>
                <td><b>{m.label}</b></td>
                <td className="sub" style={{ textAlign: "start" }}>{MODULE_HINTS[m.key]}{s && s !== cur ? <div className="daycell">المقترح: {LEVEL_TEXT[s]}</div> : null}</td>
                <td>
                  <div className="seg" role="radiogroup" aria-label={m.label}>
                    {LEVEL_KEYS.map((k) => locked ? (
                      <span key={k} className={`seg-b l-${k}${cur === k ? " on" : ""}`} title={LEVEL_HELP[k]}>{LEVEL_TEXT[k]}</span>
                    ) : (
                      <form key={k} action={setPerm}>
                        <input type="hidden" name="role" value={role.key} /><input type="hidden" name="module" value={m.key} /><input type="hidden" name="level" value={k} />
                        <button className={`seg-b l-${k}${cur === k ? " on" : ""}`} role="radio" aria-checked={cur === k} title={LEVEL_HELP[k]} disabled={cur === k}>{LEVEL_TEXT[k]}</button>
                      </form>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
        <div className="legend">
          {LEVEL_KEYS.map((k) => <span key={k}><i className={`seg-b l-${k} on`}>{LEVEL_TEXT[k]}</i> {LEVEL_HELP[k]}</span>)}
        </div>
        <div className="sub" style={{ textAlign: "start" }}>
          «مخزن المنجرة» بيظهر جوّا «المنجرة والإنتاج». اعتماد الرواتب والإجازات وترحيلها للمصروفات بدهم «اعتماد» بالموظفين والرواتب. إعطاء حساب دخول بس للمدير العام — <Link href="/settings">حسابات الدخول</Link>.
        </div>
      </div>
    </>
  );
}
