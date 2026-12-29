/** بيظهر فوراً لما تنتقل بين الصفحات لحد ما توصل بيانات الصفحة. */
export default function Loading() {
  return (
    <div className="pg-loading" role="status" aria-live="polite">
      <div className="pg-bar" />
      <div className="sk sk-h" />
      <div className="sk-row"><div className="sk" /><div className="sk" /><div className="sk" /></div>
      <div className="sk sk-t" />
      <span className="sr">جاري التحميل…</span>
    </div>
  );
}
