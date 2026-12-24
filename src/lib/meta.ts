/* Labels and enumerations shared by the whole system (Arabic UI). */

export type Role = "gm" | "factory" | "accountant" | "sales" | "warehouse" | "warehouse_in" | "support" | "driver" | "hr";
export type Level = "n" | "v" | "e" | "m";
export type Module = "dash" | "orders" | "prod" | "customers" | "support" | "inv" | "inv2" | "deliv" | "pos" | "fin" | "hr" | "settings";

export const ROLES: { key: Role; label: string }[] = [
  { key: "gm", label: "المدير العام" },
  { key: "factory", label: "مدير المنجرة" },
  { key: "accountant", label: "المحاسب" },
  { key: "sales", label: "المبيعات" },
  { key: "warehouse", label: "أمين مخزن المنجرة" },
  { key: "warehouse_in", label: "أمين مخزن الداخل" },
  { key: "support", label: "الدعم الفني" },
  { key: "driver", label: "سائق" },
  { key: "hr", label: "الموارد البشرية" },
];
export const roleLabel = (r: string) => ROLES.find((x) => x.key === r)?.label ?? r;

export const MODULES: { key: Module; label: string; href: string; icon: string; inSide?: false }[] = [
  { key: "dash", label: "لوحة القيادة", href: "/dash", icon: "M3 3h8v8H3zM13 3h8v5h-8zM13 11h8v10h-8zM3 13h8v8H3z" },
  { key: "orders", label: "الطلبيات", href: "/orders", icon: "M9 4h6l1 2h3v14H5V6h3zM9 12h6M9 16h4" },
  { key: "prod", label: "المنجرة والإنتاج", href: "/production", icon: "M3 21V9l6 4V9l6 4V5h6v16zM7 17h2M13 17h2" },
  { key: "customers", label: "التجار والوسطاء", href: "/customers", icon: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 8a3 3 0 010 6M21 20c0-2-1-4-3-4.5" },
  { key: "support", label: "الدعم الفني والكفالة", href: "/support", icon: "M4 13a8 8 0 0116 0v4a2 2 0 01-2 2h-2v-6h4M4 13v4a2 2 0 002 2h2v-6H4" },
  { key: "inv", label: "مخزن المنجرة", href: "/production/stock", icon: "M3 10l9-6 9 6v10H3zM9 20v-6h6v6", inSide: false },
  { key: "inv2", label: "مخزن الداخل", href: "/inside", icon: "M3 10l9-6 9 6v10H3zM8 20v-5h8v5M8 12h8" },
  { key: "deliv", label: "التوصيل", href: "/delivery", icon: "M2 6h12v10H2zM14 10h4l4 3v3h-8zM6 19a2 2 0 100-4 2 2 0 000 4zM18 19a2 2 0 100-4 2 2 0 000 4z" },
  { key: "pos", label: "المبيعات", href: "/sales", icon: "M3 4h2l2 12h11l2-8H6M9 20a1 1 0 100-2 1 1 0 000 2zM17 20a1 1 0 100-2 1 1 0 000 2z" },
  { key: "fin", label: "المالية والمحاسبة", href: "/finance", icon: "M4 20V10M10 20V4M16 20v-8M22 20H2" },
  { key: "hr", label: "الموظفون والرواتب", href: "/hr", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 21v-1a6 6 0 0112 0v1M20 8v6M23 11h-6" },
  { key: "settings", label: "الإعدادات والصلاحيات", href: "/settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" },
];
export const LEVELS: Record<Level, string> = { n: "—", v: "عرض", e: "تعديل", m: "اعتماد" };

/* Excel tri-state columns */
export type YN = "none" | "yes" | "no";
export type Fab = "none" | "yes" | "no" | "less" | "exist";
export const YN_VALUES: YN[] = ["none", "yes", "no"];
export const FAB_VALUES: Fab[] = ["none", "yes", "no", "less", "exist"];
export const VAL_LABEL: Record<string, string> = { none: "—", yes: "نعم", no: "لا", less: "ناقص", exist: "موجود" };
export const VAL_TONE: Record<string, string> = { none: "mu", yes: "ok", no: "er", less: "wn", exist: "in" };

/** Excel columns, in the Excel order, that are edited by tapping a coloured cell. */
export const FLAG_COLS: { key: string; label: string; kind: "yn" | "fab" }[] = [
  { key: "wood_ready", label: "جاهزة الخشب", kind: "yn" },
  { key: "fabric_ready", label: "جاهزة القماش", kind: "yn" },
  { key: "mfg_ready", label: "جاهزة التصنيع", kind: "yn" },
  { key: "fabric_needed", label: "مطلوب قماش", kind: "fab" },
  { key: "fabric_received", label: "استلام القماش", kind: "fab" },
  { key: "fabric_got", label: "استلم قماشها؟", kind: "fab" },
  { key: "fabric_returned", label: "قماش مرتجع", kind: "fab" },
  { key: "loaded", label: "تحميل الطلبية", kind: "yn" },
  { key: "sold", label: "بيع الطلبية", kind: "yn" },
];
export const FLAG_KEYS = FLAG_COLS.map((c) => c.key);
/** Status columns shown on the order sheet and the order page. */
export const MAIN_FLAGS = ["wood_ready", "fabric_ready", "mfg_ready", "fabric_received", "loaded", "sold"];

export const STAGES: { key: string; label: string; tone: string }[] = [
  { key: "new", label: "جديدة", tone: "in" },
  { key: "fabric_wait", label: "بانتظار القماش", tone: "pu" },
  { key: "production", label: "قيد التصنيع", tone: "wn" },
  { key: "ready", label: "جاهزة", tone: "ok" },
  { key: "hold", label: "واقفة", tone: "er" },
  { key: "pending", label: "بانتظار موافقة المدير", tone: "wn" },
  { key: "loaded", label: "مُحمّلة", tone: "in" },
  { key: "sold", label: "مباعة", tone: "mu" },
  { key: "cancelled", label: "ملغاة", tone: "er" },
];
export const stageOf = (k: string) => STAGES.find((s) => s.key === k) ?? STAGES[0];

export const REGIONS: Record<string, { label: string; vatKey: "w" | "i" }> = {
  w: { label: "الضفة الغربية", vatKey: "w" },
  i: { label: "الداخل", vatKey: "i" },
};

export const PAY_METHODS: Record<string, string> = { cash: "نقد", cheque: "شيك", transfer: "تحويل", card: "بطاقة" };
export const CHEQUE_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "بانتظار الإيداع", tone: "wn" },
  deposited: { label: "مودع", tone: "in" },
  cleared: { label: "محصّل", tone: "ok" },
  bounced: { label: "مرتجع", tone: "er" },
};
export const EXPENSE_CATS: Record<string, string> = {
  rent: "إيجار", utilities: "كهرباء وماء", fuel: "وقود", wages: "رواتب وأجور", maintenance: "صيانة",
  transport: "نقل", marketing: "تسويق", other: "أخرى",
};
export const SUPPLIER_KINDS: Record<string, string> = {
  wood: "موردو خشب", fabric: "موردو أقمشة", tools: "موردو عدة وأدوات", foam: "موردو إسفنج", accessories: "موردو إكسسوارات", paint: "موردو دهانات", other: "موردون آخرون",
};
export const PURCHASE_KINDS: Record<string, string> = {
  wood: "خشب", fabric: "قماش", tools: "عدة وأدوات", foam: "إسفنج", accessories: "إكسسوارات", paint: "دهانات", materials: "مواد", other: "أخرى",
};
export const supplierKind = (k: string) => SUPPLIER_KINDS[k] ?? (k === "materials" ? "موردو مواد" : k);

export const TICKET_CATS: Record<string, string> = {
  defect: "عيب تصنيع", delay: "تأخير", delivery: "مشكلة توصيل", fabric: "قماش / لون", assembly: "تركيب", payment: "حساب ودفعات", other: "أخرى",
};
export const TICKET_STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "جديدة", tone: "in" },
  in_progress: { label: "قيد المتابعة", tone: "wn" },
  waiting: { label: "بانتظار الزبون/المنجرة", tone: "pu" },
  resolved: { label: "تم الحل", tone: "ok" },
  closed: { label: "مغلقة", tone: "mu" },
};
export const PRIORITY: Record<string, { label: string; tone: string }> = {
  n: { label: "عادية", tone: "mu" },
  h: { label: "مهمة", tone: "wn" },
  u: { label: "عاجلة", tone: "er" },
};
export const TRIP_STATUS: Record<string, { label: string; tone: string }> = {
  plan: { label: "مخططة", tone: "wn" },
  road: { label: "على الطريق", tone: "in" },
  done: { label: "مكتملة", tone: "ok" },
};
export const ATT_STATUS: Record<string, { label: string; tone: string }> = {
  p: { label: "حاضر", tone: "ok" },
  l: { label: "تأخير", tone: "wn" },
  a: { label: "غياب", tone: "er" },
  o: { label: "إضافي", tone: "in" },
  v: { label: "إجازة", tone: "pu" },
};
export const WORKSHOP_KINDS: Record<string, string> = { upholstery: "تنجيد", carpentry: "نجارة", paint: "دهان", other: "أخرى" };

export const TYPES: { key: string; label: string }[] = [
  { key: "bed", label: "غرف النوم" }, { key: "sofa", label: "الصالونات والركنات" }, { key: "dining", label: "السفرة والكراسي" },
  { key: "office", label: "المكاتب والمشاريع" }, { key: "curt", label: "الستائر والمفروشات" }, { key: "cust", label: "أخرى / مخصصة" },
];
export const typeLabel = (k: string) => TYPES.find((t) => t.key === k)?.label ?? k;

/** Factory departments and their weight in an order's overall progress (from the design file). */
/** Production stations (stored keys kept for compatibility: uph = القصيص, qc = تم تجهيزها للنقل). */
export const DEPTS: { key: string; label: string; weight: number }[] = [
  { key: "carp", label: "النجارة", weight: 25 }, { key: "uph", label: "القصيص", weight: 25 },
  { key: "sew", label: "الخياطة", weight: 25 }, { key: "qc", label: "تم تجهيزها للنقل", weight: 25 },
];
export const deptLabel = (k: string) => DEPTS.find((d) => d.key === k)?.label ?? k;
export const DEPT_STEPS: Record<string, string[]> = {
  carp: ["قص الأخشاب وتجهيز القطع", "التجميع والتثبيت", "الصنفرة والدهان"],
  uph: ["قص القماش حسب القياس", "تجهيز الإسفنج", "التنجيد"],
  sew: ["الخياطة", "التشطيب والحواف", "الكي"],
  qc: ["فحص الجودة", "تغليف وحماية", "وسم الطلبية وتجهيزها للنقل"],
};
export const LEAVE_TYPES = ["سنوية", "مرضية", "طارئة", "بدون راتب"];

export const LOCATIONS: Record<string, { label: string; tone: string }> = {
  factory: { label: "بالمنجرة", tone: "mu" },
  company_wh: { label: "جاهزة بالمنجرة", tone: "in" },
  to_inside: { label: "بالطريق لمخزن الداخل", tone: "wn" },
  inside_wh: { label: "بمخزن الداخل", tone: "pu" },
  to_customer: { label: "بالطريق للزبون", tone: "wn" },
  delivered: { label: "تم التسليم للزبون", tone: "ok" },
};
export const WARRANTY: Record<string, { label: string; tone: string }> = {
  yes: { label: "ضمن الكفالة", tone: "ok" }, no: { label: "انتهت الكفالة", tone: "er" }, not_delivered: { label: "لم تُسلّم بعد", tone: "mu" },
};

export const SUPPORT_VIEWS: [string, string][] = [
  ["open", "المفتوحة"], ["done", "تمت معالجتها"], ["inw", "ضمن الكفالة"], ["outw", "خارج الكفالة"], ["mine", "المسندة لي"], ["all", "الكل"],
];

/** What each section covers after the restructure — shown on the permissions matrix. */
export const MODULE_HINTS: Record<Module, string> = {
  dash: "الطلبيات النشطة والمتأخرة والذمم ومبيعات الشهر",
  orders: "سجل الطلبيات، المراحل، القماش، طلبيات النجار والقصيص",
  prod: "نقاط العمل والمهام اليومية بالمنجرة",
  inv: "البضاعة الجاهزة والمواد الخام بالمنجرة",
  customers: "الوسطاء (التجار والمعارض) وحساباتهم وكشوف الحساب",
  support: "طلبيات الدعم الفني والكفالة، ولوحة الطلبيات بدون أسعار مع ملاحظات للمدير",
  inv2: "الوارد من المنجرة والتخزين ومواعيد التسليم",
  deliv: "النقل لمخزن الداخل والتوصيل للزبائن",
  pos: "سجل المبيعات والجرد الشهري وجرد الزبائن",
  fin: "السندات والقيود، دليل الحسابات، التقارير المحاسبية، الفواتير، المقبوضات، الشيكات، المصروفات، المشتريات، الموردون",
  hr: "الموظفون، الدوام والبصمة، الإجازات، مسير الرواتب",
  settings: "حسابات الدخول والصلاحيات والمخازن وبيانات الشركة",
};

/** Suggested levels per role (gm is always full). */
export const DEFAULT_PERMS: Record<Exclude<Role, "gm">, Partial<Record<Module, Level>>> = {
  factory: { dash: "v", orders: "m", prod: "m", inv: "m", customers: "v", support: "e", inv2: "v", deliv: "e", pos: "v", fin: "v" },
  accountant: { dash: "v", orders: "v", inv: "v", customers: "e", support: "v", inv2: "v", deliv: "v", pos: "e", fin: "m", hr: "v" },
  sales: { dash: "v", orders: "e", inv: "v", customers: "e", support: "e", inv2: "v", deliv: "v", pos: "v" },
  warehouse: { orders: "v", prod: "v", inv: "m", deliv: "e" },
  warehouse_in: { orders: "v", customers: "v", inv2: "m", deliv: "e" },
  support: { prod: "v", customers: "e", support: "m", inv2: "v", deliv: "v" },
  driver: { orders: "v", inv2: "v", deliv: "e" },
  hr: { hr: "m" },
};
