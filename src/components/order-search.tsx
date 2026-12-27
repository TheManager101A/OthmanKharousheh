/** خانة بحث عن الطلبية برقمها — بتفلتر الصفحة لحالها. */
export function OrderSearch({ q, hidden = {}, placeholder = "ابحث برقم الطلبية (مثال: 260014) أو اسم الزبون" }: { q?: string; hidden?: Record<string, string | undefined>; placeholder?: string }) {
  return (
    <form method="get" className="card filters noprint" style={{ padding: "10px 14px" }}>
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <label className="fld" style={{ flex: 1, maxWidth: 460 }}>🔎 بحث عن طلبية<input className="inp" name="q" defaultValue={q} placeholder={placeholder} /></label>
      {q ? <a href="?" className="btn">مسح</a> : null}
    </form>
  );
}
