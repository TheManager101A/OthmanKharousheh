/** خانة بحث عن الطلبية برقمها — نفس الشكل بكل الصفحات، وبتفلتر لحالها وإنت بتكتب. */
export function OrderSearch({ q, hidden = {}, placeholder = "اكتب رقم الطلبية (مثال: 260014) أو اسم الزبون أو تلفونه" }: { q?: string; hidden?: Record<string, string | undefined>; placeholder?: string }) {
  return (
    <form method="get" className="osearch noprint" role="search">
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <span className="osearch-ic" aria-hidden="true">🔎</span>
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label="بحث عن طلبية" autoComplete="off" />
      {q ? <a href="?" className="osearch-x" aria-label="مسح البحث">✕ مسح</a> : null}
    </form>
  );
}
