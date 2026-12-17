import { AutoSelect, ConfirmButton } from "@/components/forms";
import { PageHead, Tag } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { DEFAULT_PERMS, LEVELS, MODULE_HINTS, MODULES, ROLES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { resetPerms, setPerm } from "../actions";

const BG: Record<string, string> = { n: "#efe6d6", v: "#e2ecf5", e: "#f8ebd0", m: "#eae3f5" };
const TONE: Record<string, string> = { v: "in", e: "wn", m: "pu" };

export default async function Perms() {
  const me = await requireModule("settings");
  const ap = canAppr(me, "settings");
  const sb = await db();
  const { data } = await sb.from("kh_role_perms").select("role, module, level");
  const lv = (r: string, m: string) => (r === "gm" ? "m" : data?.find((x) => x.role === r && x.module === m)?.level ?? "n");
  const differs = ROLES.filter((r) => r.key !== "gm").some((r) => MODULES.some((m) => lv(r.key, m.key) !== (DEFAULT_PERMS[r.key as keyof typeof DEFAULT_PERMS]?.[m.key] ?? "n")));
  return (
    <>
      <PageHead title="الصلاحيات — الدور × القسم" sub="— : القسم ما بيظهر · عرض: بيشوف بس · تعديل: بيضيف ويعدّل · اعتماد: كمان بيحذف ويعتمد (رواتب، إجازات، صلاحيات…). المدير العام ثابت على اعتماد كامل. الصلاحيات مطبّقة بقاعدة البيانات مش بس بالواجهة.">
        {ap ? (
          <form action={resetPerms}>
            <input type="hidden" name="confirm" value="yes" />
            <ConfirmButton className="btn" message="إرجاع كل الأدوار للصلاحيات المقترحة؟ أي تعديل يدوي عملته رح يتغيّر.">↺ الصلاحيات المقترحة{differs ? " •" : ""}</ConfirmButton>
          </form>
        ) : null}
      </PageHead>
      <div className="card">
        <div className="tw"><table className="xl">
          <thead><tr><th>الدور</th>{MODULES.map((m) => <th key={m.key} title={MODULE_HINTS[m.key]}>{m.label}<div className="daycell" style={{ fontWeight: 400, maxWidth: 150, whiteSpace: "normal" }}>{MODULE_HINTS[m.key]}</div></th>)}</tr></thead>
          <tbody>{ROLES.map((r) => (
            <tr key={r.key}><td><b>{r.label}</b></td>
              {MODULES.map((m) => {
                const v = lv(r.key, m.key);
                return (
                  <td key={m.key} style={{ padding: 4 }}>
                    {ap && r.key !== "gm" ? (
                      <form action={setPerm}>
                        <input type="hidden" name="role" value={r.key} /><input type="hidden" name="module" value={m.key} />
                        <AutoSelect name="level" defaultValue={v} className="cell">{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</AutoSelect>
                      </form>
                    ) : <span className="cell" style={{ display: "block", textAlign: "center", background: BG[v] }}>{LEVELS[v as keyof typeof LEVELS]}</span>}
                  </td>
                );
              })}
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      <div className="card">
        <h2>شو بيشوف كل دور</h2>
        <div className="tw"><table>
          <tbody>{ROLES.map((r) => {
            const seen = MODULES.filter((m) => lv(r.key, m.key) !== "n");
            return (
              <tr key={r.key}><td style={{ width: 170 }}><b>{r.label}</b></td>
                <td>{seen.length ? <span className="fl" style={{ gap: 4 }}>{seen.map((m) => <Tag key={m.key} tone={TONE[lv(r.key, m.key)]}>{m.label}: {LEVELS[lv(r.key, m.key) as keyof typeof LEVELS]}</Tag>)}</span> : <span className="sub">ما بيشوف ولا قسم</span>}</td></tr>
            );
          })}</tbody>
        </table></div>
        <div className="sub" style={{ textAlign: "start" }}>«مخزن المنجرة» بيظهر جوّا قسم «المنجرة والإنتاج» (تبويبي البضاعة الجاهزة والمواد الخام). اعتماد الرواتب والإجازات وترحيل الرواتب للمصروفات بدهم «اعتماد» بالموظفين والرواتب، وإعطاء الموظف حساب دخول بس للمدير العام.</div>
      </div>
    </>
  );
}
