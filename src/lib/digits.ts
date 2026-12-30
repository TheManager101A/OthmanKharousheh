/** تمييز الأرقام المكتوبة باليد (0-9) بخوارزمية $P (سحابة نقاط) — بتشتغل بالمتصفح بدون إنترنت. */
type P = { x: number; y: number; id: number };
type Stroke = { x: number; y: number }[];

const N = 32;
const deg = (a: number) => (a * Math.PI) / 180;
// قوس: الزاوية 90 فوق، والزوايا بتمشي عكس عقارب الساعة؛ a1 < a0 يعني مع عقارب الساعة
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 24): Stroke =>
  Array.from({ length: n + 1 }, (_, i) => { const a = deg(a0 + ((a1 - a0) * i) / n); return { x: cx + rx * Math.cos(a), y: cy - ry * Math.sin(a) }; });
const line = (...pts: [number, number][]): Stroke => pts.map(([x, y]) => ({ x, y }));

const T: [string, Stroke[]][] = [
  ["0", [arc(30, 50, 28, 48, 90, 450)]],
  ["0", [arc(30, 50, 28, 48, 90, -270)]],
  ["1", [line([30, 0], [30, 100])]],
  ["1", [line([16, 18], [30, 0], [30, 100])]],
  ["1", [line([16, 18], [30, 0], [30, 100]), line([14, 100], [46, 100])]],
  ["2", [[...arc(30, 28, 27, 26, 160, -35), ...line([4, 100], [60, 100])]]],
  ["2", [[...arc(30, 28, 27, 26, 160, -20), ...line([2, 98]), ...arc(31, 92, 29, 8, 180, 360).slice(12)]]],
  ["3", [[...arc(30, 25, 26, 24, 150, -90), ...arc(30, 75, 28, 25, 90, -150)]]],
  ["3", [[...line([4, 2], [56, 2], [26, 45]), ...arc(30, 72, 27, 27, 100, -150)]]],
  ["4", [line([40, 0], [2, 68], [60, 68]), line([45, 35], [45, 100])]],
  ["4", [[...line([40, 0], [2, 68], [60, 68])], line([45, 30], [45, 100])]],
  ["4", [line([8, 0], [4, 55], [58, 55]), line([48, 0], [48, 100])]],
  ["5", [line([56, 2], [10, 2]), [...line([10, 2], [8, 45]), ...arc(30, 70, 28, 29, 145, -150)]]],
  ["5", [[...line([10, 2], [8, 45]), ...arc(30, 70, 28, 29, 145, -150)], line([10, 2], [56, 2])]],
  ["6", [[...line([52, 2], [30, 14], [12, 38], [4, 66]), ...arc(32, 74, 27, 25, 180, -180)]]],
  ["7", [line([2, 2], [60, 2], [22, 100])]],
  ["7", [line([2, 2], [60, 2], [22, 100]), line([18, 52], [52, 52])]],
  ["8", [[...arc(30, 25, 22, 24, -90, 270), ...arc(30, 75, 28, 25, 90, 450)]]],
  ["8", [[...arc(30, 25, 22, 24, -90, -450), ...arc(30, 75, 28, 25, 90, -270)]]],
  ["9", [[...arc(30, 28, 26, 27, 0, 360), ...line([56, 28], [52, 100])]]],
  ["9", [arc(30, 28, 26, 27, 0, 360), line([56, 20], [52, 100])]],
];

function cloud(strokes: Stroke[]): P[] {
  const pts: P[] = [];
  strokes.forEach((s, id) => s.forEach((p) => pts.push({ x: p.x, y: p.y, id })));
  return normalize(resample(pts, N));
}
function resample(pts: P[], n: number): P[] {
  if (pts.length < 2) return Array.from({ length: n }, () => ({ ...(pts[0] ?? { x: 0, y: 0, id: 0 }) }));
  let len = 0; for (let i = 1; i < pts.length; i++) if (pts[i].id === pts[i - 1].id) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const I = len / (n - 1) || 1; let D = 0; const out: P[] = [{ ...pts[0] }]; const src = pts.map((p) => ({ ...p }));
  for (let i = 1; i < src.length; i++) {
    if (src[i].id !== src[i - 1].id) continue;
    const d = Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y);
    if (D + d >= I && d > 0) {
      const q = { x: src[i - 1].x + ((I - D) / d) * (src[i].x - src[i - 1].x), y: src[i - 1].y + ((I - D) / d) * (src[i].y - src[i - 1].y), id: src[i].id };
      out.push(q); src.splice(i, 0, q); D = 0;
    } else D += d;
  }
  while (out.length < n) out.push({ ...src[src.length - 1] });
  return out.slice(0, n);
}
function normalize(pts: P[]): P[] {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const s = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const mx = Math.min(...xs), my = Math.min(...ys);
  const q = pts.map((p) => ({ x: (p.x - mx) / s, y: (p.y - my) / s, id: p.id }));
  const cx = q.reduce((a, p) => a + p.x, 0) / q.length, cy = q.reduce((a, p) => a + p.y, 0) / q.length;
  return q.map((p) => ({ x: p.x - cx, y: p.y - cy, id: p.id }));
}
function cloudDist(a: P[], b: P[], start: number) {
  const used = new Array(a.length).fill(false); let sum = 0, i = start, w = a.length;
  do {
    let min = Infinity, idx = -1;
    for (let j = 0; j < b.length; j++) if (!used[j]) { const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y); if (d < min) { min = d; idx = j; } }
    used[idx] = true; sum += (1 - (((i - start + a.length) % a.length) / a.length)) * min; i = (i + 1) % a.length; w--;
  } while (i !== start);
  return sum;
}
function match(a: P[], b: P[]) {
  const step = Math.floor(Math.sqrt(a.length)); let min = Infinity;
  for (let i = 0; i < a.length; i += step) min = Math.min(min, cloudDist(a, b, i), cloudDist(b, a, i));
  return min;
}
const TEMPL = T.map(([d, s]) => ({ d, c: cloud(s), ar: aspect(s) }));
function aspect(strokes: Stroke[]) {
  const xs = strokes.flat().map((p) => p.x), ys = strokes.flat().map((p) => p.y);
  return (Math.max(...xs) - Math.min(...xs)) / Math.max(1, Math.max(...ys) - Math.min(...ys));
}

/** رقم واحد من مجموعة خطوط. */
export function recognizeDigit(strokes: Stroke[]): string {
  const ar = aspect(strokes);
  if (ar < 0.25) return "1"; // خط عمودي رفيع
  const c = cloud(strokes);
  let best = "?", min = Infinity;
  TEMPL.forEach((t) => { if (t.d === "1") return; const d = match(c, t.c); if (d < min) { min = d; best = t.d; } });
  return best;
}

/** تقسيم الكتابة لأرقام حسب تداخل الخطوط أفقياً، وقراءتها من الشمال لليمين. */
export function recognizeNumber(strokes: Stroke[]): string {
  const box = (s: Stroke) => ({ x0: Math.min(...s.map((p) => p.x)), x1: Math.max(...s.map((p) => p.x)) });
  const items = strokes.filter((s) => s.length > 1).map((s) => ({ s, ...box(s) })).sort((a, b) => a.x0 - b.x0);
  const groups: { x0: number; x1: number; s: Stroke[] }[] = [];
  items.forEach((it) => {
    const g = groups[groups.length - 1];
    const ov = g ? Math.min(g.x1, it.x1) - Math.max(g.x0, it.x0) : -1;
    if (g && ov >= 0 && ov >= 0.3 * Math.min(g.x1 - g.x0, it.x1 - it.x0)) { g.s.push(it.s); g.x0 = Math.min(g.x0, it.x0); g.x1 = Math.max(g.x1, it.x1); }
    else groups.push({ x0: it.x0, x1: it.x1, s: [it.s] });
  });
  return groups.map((g) => recognizeDigit(g.s)).join("");
}
