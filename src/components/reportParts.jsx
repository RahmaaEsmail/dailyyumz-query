import {
  CheckCircle2,
  ClipboardList,
  Coins,
  Percent,
  TrendingUp,
  Users,
  UtensilsCrossed,
  XCircle,
  ChefHat,
  Building2,
  MessageSquareWarning,
} from "lucide-react";
import { Stat, StatGrid } from "@/components/ui";
import { fmtNum, money, nameOf, num, pct, toOptions } from "@/lib/format";

/** reports.php filters: [key, label, filter_options key] */
export const REPORT_SELECTS = {
  kitchen_id: ["kitchen_id", "المطبخ", "kitchens"],
  company_id: ["company_id", "الشركة", "companies"],
  category_id: ["category_id", "التصنيف", "categories"],
  menu_id: ["menu_id", "المنيو", "menus"],
  package_id: ["package_id", "الباقة", "packages"],
  courier_id: ["courier_id", "المندوب", "couriers"],
  org_id: ["org_id", "مؤسسة التوصيل", "orgs"],
  team_id: ["team_id", "الفريق", "teams"],
  order_status: ["order_status", "حالة الطلب", "order_statuses"],
  channel: ["channel", "القناة", "channels"],
  product_type: ["product_type", "نوع المنتج", "product_types"],
  settlement_status: ["settlement_status", "حالة التسوية", "settlement_statuses"],
};
export const pickSelects = (...keys) => keys.map((k) => REPORT_SELECTS[k]);
export const ALL_SELECTS = Object.values(REPORT_SELECTS);

/** Dimensions reports.php can group by */
export const GROUP_LABELS = {
  kitchen: "المطبخ",
  company: "الشركة",
  branch: "الفرع",
  meal: "الوجبة",
  category: "التصنيف",
  menu: "المنيو",
  customer: "العميل",
  courier: "المندوب",
  org: "مؤسسة التوصيل",
  team: "الفريق",
  district: "الحي",
  day: "اليوم",
  status: "الحالة",
  channel: "القناة",
};

/** Metrics available on every group / day / meal row */
export const METRICS = {
  orders_count: { label: "عدد الطلبات", fmt: fmtNum },
  quantity: { label: "الكمية (وجبات)", fmt: fmtNum },
  delivered_count: { label: "تم التسليم", fmt: fmtNum },
  canceled_count: { label: "ملغي", fmt: fmtNum },
  revenue: { label: "الإيرادات", fmt: money },
  cost: { label: "التكلفة", fmt: money },
  margin: { label: "الهامش", fmt: money },
  complaints_count: { label: "الشكاوى", fmt: fmtNum },
  customers_count: { label: "العملاء", fmt: fmtNum },
};

export function SummaryStats({ s, compact = false }) {
  const tiles = [
    ["orders_count", "عدد الطلبات", fmtNum, ClipboardList],
    ["quantity", "عدد الوجبات", fmtNum, UtensilsCrossed],
    ["delivered_count", "تم التسليم", fmtNum, CheckCircle2, "good"],
    ["canceled_count", "ملغي", fmtNum, XCircle, "bad"],
    ["delivery_rate", "نسبة التسليم", pct, Percent],
    ["revenue", "الإيرادات", money, Coins],
    ["cost", "التكلفة", money, Coins],
    ["margin", "الهامش", money, TrendingUp, "good"],
    ["customers_count", "العملاء", fmtNum, Users],
    ["kitchens_count", "المطابخ", fmtNum, ChefHat],
    ["companies_count", "الشركات", fmtNum, Building2],
    ["complaints_count", "الشكاوى", fmtNum, MessageSquareWarning],
    ["avg_orders_per_day", "متوسط الطلبات / يوم", fmtNum],
    ["avg_order_value", "متوسط قيمة الطلب", money],
    ["p2c_count", "طلبات الأفراد", fmtNum],
    ["p2p_count", "طلبات الشركات", fmtNum],
  ].filter(([k]) => s?.[k] !== undefined && s?.[k] !== null);
  const shown = compact ? tiles.slice(0, 10) : tiles;
  if (!shown.length) return null;
  return (
    <StatGrid>
      {shown.map(([k, label, fmt, Icon, tone]) => (
        <Stat key={k} label={label} value={fmt(s[k])} icon={Icon} tone={tone} />
      ))}
    </StatGrid>
  );
}

/** The "top" facts the API sends in summary (top_meal, top_kitchen ...) */
export function Highlights({ s }) {
  const items = [
    ["top_meal", "الأكثر طلبًا"],
    ["top_kitchen", "أنشط مطبخ"],
    ["top_company", "أنشط شركة"],
    ["busiest_day", "أكثر يوم ازدحامًا"],
  ].filter(([k]) => s?.[k]);
  if (!items.length) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {items.map(([k, label]) => {
        const v = s[k];
        const name = typeof v === "object" ? nameOf(v) || v.date || "" : v;
        const extra = typeof v === "object" ? v.orders_count ?? v.quantity : undefined;
        return (
          <div key={k} className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5">
            <p className="text-[11px] font-bold text-muted-foreground">{label}</p>
            <p className="text-sm font-black mt-1">{String(name || "—")}</p>
            {extra !== undefined && <p className="text-[11px] text-muted-foreground mt-0.5">{fmtNum(extra)} طلب</p>}
          </div>
        );
      })}
    </div>
  );
}

/** days[] → chart rows */
export const daysToSeries = (days) =>
  (days || []).map((d) => ({
    label: d.date ? d.date.slice(5) : d.day_name,
    date: d.date,
    orders_count: num(d.orders_count),
    quantity: num(d.quantity),
    revenue: num(d.revenue),
    cost: num(d.cost),
    margin: num(d.margin),
  }));

/** Sum days[].status_counts → [{ label, value }] using the status labels from filter options */
export const statusBreakdown = (days, statusOptions) => {
  const labels = Object.fromEntries(toOptions(statusOptions).map((o) => [o.value, o.label]));
  const totals = {};
  (days || []).forEach((d) =>
    Object.entries(d.status_counts || {}).forEach(([k, v]) => {
      totals[k] = (totals[k] || 0) + num(v);
    }),
  );
  return Object.entries(totals)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ label: labels[k] || k, value: v, color: STATUS_COLORS[k] }));
};

const STATUS_COLORS = {
  delivered: "#3c7935",
  received: "#3c7935",
  canceled: "#dc2626",
  cancelled: "#dc2626",
  rejected: "#dc2626",
  problem: "#d97706",
  failed: "#d97706",
};

/** groups[] → flat rows (summary fields on the row) */
export const groupsToRows = (groups) =>
  (groups || []).map((g) => {
    const s = g.summary || {};
    return {
      key: g.key,
      label: g.label || nameOf(g) || String(g.key ?? "—"),
      orders_count: num(s.orders_count),
      quantity: num(s.quantity),
      delivered_count: num(s.delivered_count),
      canceled_count: num(s.canceled_count),
      delivery_rate: s.delivery_rate,
      revenue: num(s.revenue),
      cost: num(s.cost),
      margin: num(s.margin),
      complaints_count: num(s.complaints_count),
      customers_count: num(s.customers_count),
    };
  });

export const GROUP_COLUMNS = (dimLabel) => [
  { key: "label", label: dimLabel, value: (r) => r.label },
  { key: "orders_count", label: "الطلبات", value: (r) => r.orders_count, cell: (r) => fmtNum(r.orders_count), numeric: true },
  { key: "quantity", label: "الوجبات", value: (r) => r.quantity, cell: (r) => fmtNum(r.quantity), numeric: true },
  { key: "delivered_count", label: "تم التسليم", value: (r) => r.delivered_count, cell: (r) => fmtNum(r.delivered_count), numeric: true },
  { key: "canceled_count", label: "ملغي", value: (r) => r.canceled_count, cell: (r) => fmtNum(r.canceled_count), numeric: true },
  { key: "delivery_rate", label: "نسبة التسليم", value: (r) => r.delivery_rate, cell: (r) => (r.delivery_rate !== undefined ? pct(r.delivery_rate) : "—"), numeric: true },
  { key: "revenue", label: "الإيرادات", value: (r) => r.revenue, cell: (r) => money(r.revenue), numeric: true },
  { key: "cost", label: "التكلفة", value: (r) => r.cost, cell: (r) => money(r.cost), numeric: true },
  { key: "margin", label: "الهامش", value: (r) => r.margin, cell: (r) => money(r.margin), numeric: true },
  { key: "complaints_count", label: "الشكاوى", value: (r) => r.complaints_count, cell: (r) => fmtNum(r.complaints_count), numeric: true },
];
