import { AutoSelect } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { canAppr, requireModule } from "@/lib/auth";
import { LEVELS, MODULES, ROLES } from "@/lib/meta";
import { db } from "@/lib/supabase/server";
import { setPerm } from "../actions";

const BG: Record<string, string> = { n: "#efe6d6", v: "#e2ecf5", e: "#f8ebd0", m: "#eae3f5" };

export default async function Perms() {
  const me = await requireModule("settings");
  const ap = canAppr(me, "settings");
  const sb = await db();
  const { data } = await sb.from("kh_role_perms").select("role, module, level");
  const lv = (r: string, m: string) => data?.find((x) => x.role === r && x.module === m)?.level ?? "n";
  return (
    <>
      <PageHead title="مصفوفة الصلاحيات — الدور × القسم" sub="— لا يظهر القسم · عرض: يشوف فقط · تعديل: يضيف ويعدّل · اعتماد: كمان بيحذف ويعتمد (رواتب، صلاحيات…). المدير العام ثابت على اعتماد كامل. الصلاحيات مطبّقة على مستوى قاعدة البيانات مش بس بالواجهة." />
      <div className="card">
        <div className="tw"><table className="xl">
          <thead><tr><th>الدور</th>{MODULES.map((m) => <th key={m.key}>{m.label}</th>)}</tr></thead>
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
    </>
  );
}
