import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileSearch,
  MessageCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getQueries } from "@/api/api";
import { Button, Card, Empty, ErrorBox, Loading, PageHeader, Section, Stat, StatGrid, Tabs } from "@/components/ui";
import { Labeled, field } from "@/components/FiltersBar";
import { DATE_PRESETS } from "@/lib/format";
import { fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

const QueryMap = lazy(() => import("@/components/QueryMap"));

/* ------------------------------------------------------------------ */
/* تعريفات التقارير والفلاتر  (مفيش زون ولا شيفت — زون واحد وشيفت واحد بس) */
/* ------------------------------------------------------------------ */
const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const COMMON_COLS = [
  ["total_orders", "إجمالي الطلبات", "number"],
  ["delivered", "تم التوصيل", "number"],
  ["failed", "فاشل", "number"],
  ["in_progress", "جاري", "number"],
  ["canceled", "ملغي", "number"],
  ["delivery_rate", "نسبة التوصيل", "rate"],
  ["revenue", "الإيراد", "money"],
  ["clients", "العملاء", "number"],
  ["active_days", "أيام النشاط", "number"],
  ["first_date", "أول تاريخ", "date"],
  ["last_date", "آخر تاريخ", "date"],
];

const MAIN = {
  kitchens: {
    title: "خريطة المطاعم",
    count: ["kitchens", "عدد المطابخ"],
    idFilter: "kitchen_ids",
    cols: [
      ["code", "الكود", "text"],
      ["name", "الاسم", "text"],
      ["kitchen_type_text", "النوع", "text"],
      ["city", "المدينة", "text"],
      ["district", "الحي", "text"],
      ["lat", "خط العرض", "coord"],
      ["lng", "خط الطول", "coord"],
      ["couriers", "المناديب", "number"],
      ["companies", "الشركات", "number"],
      ...COMMON_COLS,
    ],
    basic: ["kitchen_type", "kitchen_ids", "courier_ids", "company_ids", "city_ids", "district_ids", "order_statuses", "search"],
    advanced: ["customer_type", "meal_ids", "settlement_status", "min_orders", "has_location", "sort"],
    noLocationNote: "الإحداثيات بتتسجل من صفحة المطبخ.",
  },
  couriers: {
    title: "المناديب والطلبات",
    count: ["couriers", "عدد المناديب"],
    idFilter: "courier_ids",
    cols: [
      ["code", "الكود", "text"],
      ["name", "الاسم", "text"],
      ["phone", "الهاتف", "phone"],
      ["vehicle", "المركبة", "text"],
      ["courier_status", "الحالة", "text"],
      ["team", "الفريق", "text"],
      ["org", "المؤسسة", "text"],
      ["city", "المدينة", "text"],
      ["lat", "خط العرض", "coord"],
      ["lng", "خط الطول", "coord"],
      ["last_seen_at", "آخر ظهور", "date"],
      ["kitchens", "المطابخ", "number"],
      ["companies", "الشركات", "number"],
      ["locations", "اللوكيشنات", "number"],
      ["avg_per_day", "متوسط/يوم", "number"],
      ...COMMON_COLS,
    ],
    basic: ["team_ids", "org_ids", "courier_ids", "kitchen_ids", "company_ids", "city_ids", "district_ids", "order_statuses", "search"],
    advanced: ["customer_type", "meal_ids", "settlement_status", "min_orders", "has_location", "sort"],
    noLocationNote: "اللوكيشن هو آخر مكان سجّله المندوب.",
  },
  companies: {
    title: "طلبات الشركات لكل لوكيشن",
    count: ["companies", "عدد الشركات"],
    idFilter: "location_ids",
    cols: [
      ["company_name", "الشركة", "text"],
      ["code", "الكود", "text"],
      ["branch_name", "الفرع", "text"],
      ["location_name", "اللوكيشن", "text"],
      ["lat", "خط العرض", "coord"],
      ["lng", "خط الطول", "coord"],
      ["kitchens_names", "المطابخ", "text"],
      ["kitchens", "عدد المطابخ", "number"],
      ["couriers", "المناديب", "number"],
      ["meals", "الوجبات", "number"],
      ...COMMON_COLS,
    ],
    basic: ["group_by", "company_ids", "branch_ids", "location_ids", "kitchen_ids", "courier_ids", "city_ids", "district_ids", "order_statuses", "search"],
    advanced: ["meal_ids", "settlement_status", "min_orders", "has_location", "sort"],
    noLocationNote: "",
    pivot: "location",
  },
};

/** الـ queries الإضافية — الأعمدة بتيجي من الـ API نفسه */
const EXTRA = {
  orders_status: { title: "حالة الطلبات وعددها خلال فترة", filters: [] },
  total_orders: { title: "إجمالي الطلبات", filters: [] },
  company_orders_by_date: { title: "أعداد طلبات الشركات بالتاريخ", filters: ["company_ids"] },
  orders_by_plan_days: { title: "الطلبات حسب مدة الباقة", filters: [] },
  orders_by_category: { title: "الطلبات حسب تصنيف الأكل", filters: [] },
  category_clients_per_kitchen: { title: "عملاء كل تصنيف لكل مطعم", filters: ["kitchen_ids"] },
  drivers_unsuccessful: { title: "مناديب عندهم طلبات غير ناجحة", filters: ["team_ids", "courier_ids"] },
  multi_orders_clients: { title: "عملاء عندهم أكتر من طلب", filters: ["min_count"] },
  orders_vs_drivers: { title: "الطلبات مقابل عدد المناديب", filters: [], fixed: { group_by: "date" } },
  driver_orders_per_time: { title: "طلبات المندوب حسب الساعة", filters: ["courier_ids"] },
  driver_team_search: { title: "بحث المناديب والفرق", filters: ["search", "team_ids", "org_ids"] },
  delivery_cost_per_driver: { title: "متوسط تكلفة التوصيل لكل مندوب", filters: ["org_ids", "team_ids", "courier_ids"] },
  city_drivers_orders: { title: "المدن / المناديب / الطلبات", filters: [] },
  active_drivers: { title: "المناديب النشطين", filters: ["team_ids", "org_ids"] },
  failed_orders_contact: { title: "تواصل الطلبات الفاشلة", filters: ["order_statuses"] },
};

const F = {
  kitchen_ids: { label: "المطبخ", type: "multi", src: "kitchens" },
  courier_ids: { label: "المندوب", type: "multi", src: "couriers" },
  team_ids: { label: "الفريق", type: "multi", src: "teams" },
  org_ids: { label: "مؤسسة التوصيل", type: "multi", src: "orgs" },
  company_ids: { label: "الشركة", type: "multi", src: "companies" },
  branch_ids: { label: "الفرع", type: "multi", src: "branches", dep: (o, f) => !f.company_ids?.length || f.company_ids.includes(String(o.company_id)) },
  location_ids: {
    label: "اللوكيشن",
    type: "multi",
    src: "locations",
    dep: (o, f) =>
      f.branch_ids?.length ? f.branch_ids.includes(String(o.branch_id)) : !f.company_ids?.length || f.company_ids.includes(String(o.company_id)),
  },
  city_ids: { label: "المدينة", type: "multi", src: "cities" },
  district_ids: { label: "الحي", type: "multi", src: "districts", dep: (o, f) => !f.city_ids?.length || f.city_ids.includes(String(o.city_id)) },
  meal_ids: { label: "الوجبة", type: "multi", src: "meals" },
  order_statuses: { label: "حالة الطلب", type: "multi", src: "order_statuses" },
  kitchen_type: { label: "نوع المطبخ", type: "select", src: "kitchen_types" },
  customer_type: { label: "نوع العميل", type: "select", src: "customer_types" },
  settlement_status: { label: "حالة التسوية", type: "select", fixed: [["settled", "مُسوّى"], ["unsettled", "غير مُسوّى"]] },
  sort: { label: "الترتيب", type: "select", fixed: [["orders", "الطلبات"], ["delivered", "تم التوصيل"], ["revenue", "الإيراد"], ["failed", "فاشل"], ["name", "الاسم"]] },
  group_by: { label: "تجميع حسب", type: "select", fixed: [["company", "شركة"], ["branch", "فرع"], ["location", "لوكيشن"]], noAll: true, def: "location" },
  search: { label: "بحث", type: "text" },
  min_orders: { label: "أقل عدد طلبات", type: "number" },
  min_count: { label: "أقل عدد (افتراضي 2)", type: "number" },
  has_location: { label: "اللي ليهم لوكيشن بس", type: "check" },
};
const ARRAY_KEYS = new Set(Object.entries(F).filter(([, d]) => d.type === "multi").map(([k]) => k));
const RESERVED = new Set(["q", "tab", "pivot", "date_from", "date_to"]);

/* ------------------------------------------------------------------ */
/* مساعدات                                                             */
/* ------------------------------------------------------------------ */
const readFilters = (sp) => {
  const f = {};
  sp.forEach((v, k) => {
    if (k === "q" || k === "tab") return;
    f[k] = ARRAY_KEYS.has(k) ? v.split(",").filter(Boolean) : v;
  });
  return f;
};

const toBody = (filters) => {
  const out = {};
  Object.entries(filters).forEach(([k, v]) => {
    if (v === "" || v === null || v === undefined || (Array.isArray(v) && !v.length)) return;
    if (ARRAY_KEYS.has(k)) out[k] = k === "order_statuses" ? v : v.map((x) => (/^\d+$/.test(x) ? Number(x) : x));
    else if (F[k]?.type === "check") out[k] = v === "1" || v === true ? 1 : undefined;
    else if (F[k]?.type === "number") out[k] = Number(v);
    else out[k] = v;
  });
  return out;
};

function useDebounced(value, ms = 400) {
  const [v, setV] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ms]);
  return v;
}

const optText = (o) => String(o?.text ?? o?.label ?? o?.name ?? o?.value ?? "");
const asOptions = (list) => (Array.isArray(list) ? list : []).map((o) => ({ ...o, value: String(o.value ?? o.id), text: optText(o) }));
const ltr = (v) => (
  <span dir="ltr" className="tabular-nums inline-block">
    {v}
  </span>
);

const useLocalStorage = (key, initial) => {
  const [v, setV] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(v)), [key, v]);
  return [v, setV];
};

/* ------------------------------------------------------------------ */
/* حقول الفلاتر                                                         */
/* ------------------------------------------------------------------ */
function MultiSelect({ options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState("");
  const list = options.filter((o) => o.text.toLowerCase().includes(s.toLowerCase())).slice(0, 200);
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} className={cn(field, "w-full sm:w-52 flex items-center justify-between gap-2 cursor-pointer")}>
        <span className="truncate">{value.length ? `${value.length} مختار` : "الكل"}</span>
        <ChevronDown className="size-3.5 shrink-0" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute z-40 mt-1 w-64 rounded-xl border border-border bg-card shadow-lg p-2 space-y-1">
            <input className={cn(field, "w-full")} placeholder="بحث..." value={s} onChange={(e) => setS(e.target.value)} autoFocus />
            <div className="max-h-56 overflow-auto">
              {list.map((o) => (
                <label key={o.value} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted/50 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
                  <span className="truncate" title={o.text}>
                    {o.text}
                  </span>
                </label>
              ))}
              {!list.length && <p className="text-[11px] text-muted-foreground p-2">لا توجد نتائج</p>}
            </div>
            {value.length > 0 && (
              <button type="button" className="text-[11px] font-bold text-primary px-2" onClick={() => onChange([])}>
                مسح الاختيار
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function FilterField({ k, filters, set, opts }) {
  const d = F[k];
  if (!d) return null;
  const value = filters[k];
  let body = null;
  if (d.type === "multi") {
    const options = asOptions(opts[d.src]).filter((o) => (d.dep ? d.dep(o, filters) : true));
    if (!options.length && !(value || []).length) return null;
    body = <MultiSelect options={options} value={value || []} onChange={(v) => set({ [k]: v })} />;
  } else if (d.type === "select") {
    const options = d.fixed ? d.fixed.map(([v, t]) => ({ value: v, text: t })) : asOptions(opts[d.src]);
    if (!options.length) return null;
    body = (
      <select className={cn(field, "w-full sm:w-44")} value={value ?? d.def ?? ""} onChange={(e) => set({ [k]: e.target.value })}>
        {!d.noAll && <option value="">الكل</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.text}
          </option>
        ))}
      </select>
    );
  } else if (d.type === "check") {
    return (
      <label className="flex items-center gap-2 text-xs font-bold h-9 mt-4 cursor-pointer">
        <input type="checkbox" checked={value === "1"} onChange={(e) => set({ [k]: e.target.checked ? "1" : "" })} />
        {d.label}
      </label>
    );
  } else {
    body = (
      <input
        className={cn(field, "w-full sm:w-44")}
        type={d.type === "number" ? "number" : "text"}
        min={d.type === "number" ? 0 : undefined}
        value={value ?? ""}
        onChange={(e) => set({ [k]: e.target.value })}
      />
    );
  }
  return <Labeled label={d.label}>{body}</Labeled>;
}

/* ------------------------------------------------------------------ */
/* الجدول                                                              */
/* ------------------------------------------------------------------ */
function CellValue({ c, r }) {
  const v = r[c.key];
  if (v === null || v === undefined || v === "") return <span className="text-muted-foreground">—</span>;
  switch (c.type) {
    case "number":
      return ltr(fmtNum(v));
    case "money":
      return ltr(`${fmtNum(v)} ر.س`);
    case "percent":
      return ltr(`${fmtNum(v)}%`);
    case "rate": {
      const n = Number(v) || 0;
      const color = n < 50 ? "bg-red-500" : n <= 80 ? "bg-amber-500" : "bg-emerald-600";
      return (
        <div className="flex items-center gap-2 min-w-24">
          <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
            <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, n)}%` }} />
          </div>
          {ltr(`${fmtNum(n)}%`)}
        </div>
      );
    }
    case "coord":
      return ltr(Number(v).toFixed(2));
    case "date":
      return ltr(String(v));
    case "phone": {
      const digits = String(v).replace(/\D/g, "");
      return (
        <span className="inline-flex items-center gap-1.5">
          <a href={`tel:${v}`} dir="ltr" className="text-primary hover:underline tabular-nums" onClick={(e) => e.stopPropagation()}>
            {v}
          </a>
          <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title="واتساب">
            <MessageCircle className="size-3.5 text-emerald-600" />
          </a>
        </span>
      );
    }
    default:
      return <span title={String(v)}>{String(v)}</span>;
  }
}

const plain = (c, r) => {
  const v = r[c.key];
  if (v === null || v === undefined) return "";
  return c.type === "coord" ? Number(v).toFixed(2) : v;
};

function DataGrid({ qKey, columns, rows, search, setSearch, onRowClick, exportName }) {
  const [hidden, setHidden] = useLocalStorage(`queries-cols-${qKey}`, []);
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(0);
  const [colsOpen, setColsOpen] = useState(false);
  const visible = columns.filter((c) => !hidden.includes(c.key));

  const list = useMemo(() => {
    let l = rows;
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      l = l.filter((r) => columns.some((c) => String(r[c.key] ?? "").toLowerCase().includes(s)));
    }
    if (sort) {
      l = [...l].sort((a, b) => {
        const x = a[sort.key];
        const y = b[sort.key];
        const nx = Number(x);
        const ny = Number(y);
        const cmp = x !== "" && y !== "" && x != null && y != null && !isNaN(nx) && !isNaN(ny) ? nx - ny : String(x ?? "").localeCompare(String(y ?? ""), "ar");
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return l;
  }, [rows, search, sort, columns]);

  useEffect(() => setPage(0), [search, rows]);
  const PAGE = 50;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const shown = list.slice(cur * PAGE, cur * PAGE + PAGE);

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [visible.map((c) => esc(c.label)).join(","), ...list.map((r) => visible.map((c) => esc(plain(c, r))).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${exportName}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const toggleSort = (key) => setSort((s) => (s?.key !== key ? { key, dir: "desc" } : s.dir === "desc" ? { key, dir: "asc" } : null));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-40 sm:flex-none">
          <Search className="size-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className={cn(field, "ps-8 w-full sm:w-56")} placeholder="بحث في الجدول..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="text-[11px] text-muted-foreground">{list.length} صف</span>
        <div className="relative ms-auto flex gap-2">
          <Button variant="outline" onClick={() => setColsOpen(!colsOpen)}>
            <Columns3 className="size-4" /> الأعمدة
          </Button>
          {colsOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setColsOpen(false)} />
              <div className="absolute end-0 top-10 z-40 w-56 max-h-72 overflow-auto rounded-xl border border-border bg-card shadow-lg p-2">
                {columns.map((c) => (
                  <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted/50 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!hidden.includes(c.key)}
                      onChange={() => setHidden(hidden.includes(c.key) ? hidden.filter((k) => k !== c.key) : [...hidden, c.key])}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </>
          )}
          <Button variant="outline" onClick={exportCsv} disabled={!list.length} className="text-emerald-700 border-emerald-300">
            <Download className="size-4" /> CSV
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground">
              {visible.map((c) => (
                <th key={c.key} className="text-start p-2.5 font-bold whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground">
                    {c.label}
                    {sort?.key === c.key && (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i} onClick={() => onRowClick?.(r)} className={cn("border-t border-border/40 hover:bg-muted/20", onRowClick && "cursor-pointer")}>
                {visible.map((c) => (
                  <td key={c.key} className="p-2.5 font-semibold whitespace-nowrap max-w-64 truncate">
                    <CellValue c={c} r={r} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <Button variant="outline" className="h-8 px-2" disabled={cur === 0} onClick={() => setPage(cur - 1)}>
            <ChevronRight className="size-4" />
          </Button>
          <span className="tabular-nums">
            {cur + 1} / {pages}
          </span>
          <Button variant="outline" className="h-8 px-2" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>
            <ChevronLeft className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pivot + Chart                                                       */
/* ------------------------------------------------------------------ */
function PivotView({ pivot }) {
  const [flip, setFlip] = useState(false);
  if (!pivot?.rows?.length) return <Empty />;
  // normal: rows × columns ; flipped: columns × rows (done on the client)
  const cols = pivot.columns || [];
  const grid = flip
    ? {
        columns: pivot.rows.map((r) => ({ key: r.key, label: r.label })),
        rows: cols.map((c, ci) => ({ key: c.key, label: c.label, values: pivot.rows.map((r) => r.values[ci] ?? 0) })),
      }
    : { columns: cols, rows: pivot.rows.map((r) => ({ key: r.key, label: r.label, values: r.values })) };
  const rowTotal = (r) => r.values.reduce((s, v) => s + Number(v || 0), 0);
  const colTotals = grid.columns.map((_, i) => grid.rows.reduce((s, r) => s + Number(r.values[i] || 0), 0));
  const max = Math.max(1, ...grid.rows.flatMap((r) => r.values.map(Number)));
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={() => setFlip(!flip)}>
        <ArrowLeftRight className="size-4" /> عكس الصفوف والأعمدة
      </Button>
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground">
              <th className="text-start p-2.5 font-bold sticky start-0 bg-muted">{pivot.by || ""}</th>
              {grid.columns.map((c) => (
                <th key={c.key} className="p-2.5 font-bold whitespace-nowrap">
                  {c.label}
                </th>
              ))}
              <th className="p-2.5 font-black">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((r) => (
              <tr key={r.key} className="border-t border-border/40">
                <td className="p-2.5 font-bold whitespace-nowrap sticky start-0 bg-card">{r.label}</td>
                {r.values.map((v, i) => {
                  const n = Number(v) || 0;
                  return (
                    <td
                      key={i}
                      className={cn("p-2.5 text-center tabular-nums font-semibold", n === 0 && "text-muted-foreground/40")}
                      style={n ? { background: `rgba(60,121,53,${0.08 + (n / max) * 0.6})`, color: n / max > 0.6 ? "#fff" : undefined } : undefined}
                    >
                      {fmtNum(n)}
                    </td>
                  );
                })}
                <td className="p-2.5 text-center font-black tabular-nums">{fmtNum(rowTotal(r))}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-border bg-primary/5 font-black">
              <td className="p-2.5 sticky start-0 bg-primary/5">الإجمالي</td>
              {colTotals.map((v, i) => (
                <td key={i} className="p-2.5 text-center tabular-nums">
                  {fmtNum(v)}
                </td>
              ))}
              <td className="p-2.5 text-center tabular-nums">{fmtNum(colTotals.reduce((s, v) => s + v, 0))}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

const PALETTE = ["#3c7935", "#2563eb", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

function ChartView({ chart, data, columns }) {
  if (!chart || !data?.length) return <Empty />;
  const label = (k) => columns.find((c) => c.key === k)?.label || k;
  const ys = chart.y || [];
  const rows = data.map((r) => ({ ...r, ...Object.fromEntries(ys.map((k) => [k, Number(r[k]) || 0])) }));
  return (
    <div dir="ltr" style={{ height: 360 }}>
      <ResponsiveContainer width="100%" height="100%">
        {chart.type === "pie" ? (
          <PieChart>
            <Pie data={rows} dataKey={ys[0]} nameKey={chart.x} outerRadius={130} label>
              {rows.map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        ) : chart.type === "line" ? (
          <LineChart data={rows}>
            <CartesianGrid stroke="#e5e7eb" vertical={false} />
            <XAxis dataKey={chart.x} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            {ys.map((k, i) => (
              <Line key={k} dataKey={k} name={label(k)} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={rows.length < 32} />
            ))}
          </LineChart>
        ) : (
          <BarChart data={rows}>
            <CartesianGrid stroke="#e5e7eb" vertical={false} />
            <XAxis dataKey={chart.x} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            {ys.map((k, i) => (
              <Bar key={k} dataKey={k} name={label(k)} fill={PALETTE[i % PALETTE.length]} stackId={chart.stacked ? "s" : undefined} />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* درج تفاصيل الصف                                                     */
/* ------------------------------------------------------------------ */
function RowDrawer({ row, columns, def, body, onClose, onMap }) {
  const id = def.idFilter === "location_ids" ? row.location_id ?? row.id : row.id;
  const { data, isLoading } = useQuery({
    queryKey: ["queries-row", def.idFilter, id, body.date_from, body.date_to],
    queryFn: () => getQueries({ ...body, pivot: "date", [def.idFilter]: [id] }),
    enabled: id != null,
  });
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="w-full max-w-xl h-full bg-card overflow-auto p-4 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-black text-sm">{row.name || row.company_name || row.location_name || "تفاصيل"}</h3>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className="size-5" />
          </button>
        </div>
        {row.lat != null && row.lng != null && (
          <Button variant="outline" onClick={() => onMap(String(id))}>
            عرض على الخريطة
          </Button>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          {columns.map((c) => (
            <div key={c.key} className="min-w-0">
              <dt className="text-[10px] text-muted-foreground font-bold">{c.label}</dt>
              <dd className="text-xs font-semibold truncate">
                <CellValue c={c} r={row} />
              </dd>
            </div>
          ))}
        </dl>
        <div>
          <h4 className="text-xs font-black mb-2">الطلبات يوميًا</h4>
          {isLoading ? <Loading text="جاري التحميل..." /> : <PivotView pivot={data?.pivot} />}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* الصفحة                                                              */
/* ------------------------------------------------------------------ */
export default function Queries() {
  return <QueryReport />;
}

/**
 * fixedQuery: تقرير واحد مدمج جوه صفحة تانية (المطاعم / المناديب / الشركات) —
 * الفلاتر بتتحفظ في الـ state مش في الـ URL عشان ماتتلخبطش مع فلاتر الصفحة.
 */
export function QueryReport({ fixedQuery }) {
  const [urlSp, setUrlSp] = useSearchParams();
  const [localSp, setLocalSp] = useState(() => new URLSearchParams({ q: fixedQuery || "" }));
  const sp = fixedQuery ? localSp : urlSp;
  const setSp = fixedQuery ? (p) => setLocalSp(p) : setUrlSp;
  const q = fixedQuery || sp.get("q") || "kitchens";
  const main = MAIN[q];
  const extra = EXTRA[q];

  const filters = useMemo(() => ({ date_from: todayIso(), date_to: todayIso(), ...readFilters(sp) }), [sp]);
  const write = (next, qq = q) => {
    const p = new URLSearchParams();
    p.set("q", qq);
    Object.entries(next).forEach(([k, v]) => {
      const val = Array.isArray(v) ? v.join(",") : v;
      if (val !== "" && val != null && val !== false) p.set(k, val);
    });
    setSp(p, { replace: true });
  };
  const set = (patch) => write({ ...filters, ...patch });
  const selectQuery = (k) => {
    write({ date_from: filters.date_from, date_to: filters.date_to }, k);
    setTab(null);
    setSearch("");
    setShowList(false);
  };

  const [tab, setTab] = useState(null);
  const [search, setSearch] = useState("");
  const [showAdv, setShowAdv] = useState(false);
  const [showFilters, setShowFilters] = useState(true);
  const [showList, setShowList] = useState(false);
  const [listSearch, setListSearch] = useState("");
  const [favs, setFavs] = useLocalStorage("queries-favs", []);
  const [drawer, setDrawer] = useState(null);
  const [focusKey, setFocusKey] = useState(null);

  const { data: optRes } = useQuery({ queryKey: ["queries-options"], queryFn: () => getQueries({ query: "options" }), staleTime: Infinity });
  const opts = optRes?.data || {};

  const days = (new Date(filters.date_to) - new Date(filters.date_from)) / 86400000;
  const dateError =
    filters.date_from > filters.date_to ? "تاريخ البداية بعد تاريخ النهاية" : days > 366 ? "أقصى فترة سنة واحدة" : "";

  const pivotOptions = asOptions(opts.pivots).filter((o) => !/shift|zone/i.test(o.value));
  // الـ pivot الافتراضي للتقرير (مثلاً الشركات حسب اللوكيشن) لو الـ API بيدعمه، غير كده بالتاريخ
  const defaultPivot = main?.pivot && pivotOptions.some((o) => o.value === main.pivot) ? main.pivot : "date";

  const debounced = useDebounced(filters);
  const body = useMemo(
    () => ({ query: q, pivot: debounced.pivot || defaultPivot, ...(extra?.fixed || {}), ...toBody(debounced) }),
    [q, debounced, extra, defaultPivot],
  );
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["queries", body],
    queryFn: () => getQueries(body),
    enabled: !dateError,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const columns = useMemo(
    () => (main ? main.cols.map(([key, label, type]) => ({ key, label, type })) : data?.columns || []),
    [main, data],
  );
  const rows = data?.data || [];
  const markers = data?.markers || [];
  const hasPivot = !!data?.pivot && (!extra || data.pivot);
  const tabs = [];
  if (extra && hasPivot) tabs.push(["pivot", "Pivot Table"]);
  tabs.push(["table", "الجدول"]);
  if (main) tabs.push(["map", "الخريطة"]);
  if (main && hasPivot) tabs.push(["pivot", "Pivot Table"]);
  if (extra && data?.chart) tabs.push(["chart", "رسم بياني"]);
  const active = tabs.some(([id]) => id === tab) ? tab : tabs[0]?.[0] || "table";

  const title = (typeof data?.message === "string" && data.message && data.message !== "success" ? data.message : null) || main?.title || extra?.title || "Queries";
  const totals = data?.totals || {};

  const cards = main
    ? [
        ["total_orders", "إجمالي الطلبات", (v) => fmtNum(v)],
        ["delivered", "تم التوصيل", (v) => fmtNum(v)],
        ["delivery_rate", "نسبة التوصيل", (v) => `${fmtNum(v)}%`],
        ["failed", "فاشل", (v) => fmtNum(v)],
        ["in_progress", "جاري", (v) => fmtNum(v)],
        ["revenue", "الإيراد", (v) => `${fmtNum(v)} ر.س`],
        ["clients", "العملاء", (v) => fmtNum(v)],
        [main.count[0], main.count[1], (v) => fmtNum(v)],
      ].filter(([k]) => totals[k] !== undefined && totals[k] !== null)
    : [
        ["rows", "عدد الصفوف", (v) => fmtNum(v)],
        ...Object.keys(totals)
          .filter((k) => k !== "rows")
          .map((k) => [k, columns.find((c) => c.key === k)?.label || k, (v) => fmtNum(v)]),
      ].filter(([k]) => totals[k] !== undefined && totals[k] !== null);

  // الفلاتر النشطة كـ chips
  const labelOf = (k, v) => {
    const d = F[k];
    const list = d?.src ? asOptions(opts[d.src]) : d?.fixed?.map(([value, text]) => ({ value, text })) || [];
    return list.find((o) => o.value === String(v))?.text || String(v);
  };
  const chips = Object.entries(filters)
    .filter(([k, v]) => !RESERVED.has(k) && F[k] && (Array.isArray(v) ? v.length : v !== "" && v != null))
    .flatMap(([k, v]) =>
      Array.isArray(v)
        ? v.map((x) => ({ k, x, text: `${F[k].label}: ${labelOf(k, x)}`, remove: () => set({ [k]: v.filter((y) => y !== x) }) }))
        : [{ k, text: `${F[k].label}: ${F[k].type === "check" ? "نعم" : labelOf(k, v)}`, remove: () => set({ [k]: "" }) }],
    );

  const basic = main ? main.basic : extra?.filters || [];
  const advanced = main ? main.advanced : [];

  const allQueries = useMemo(() => {
    const fromApi = asOptions(opts.queries);
    const base = fromApi.length ? fromApi : [...Object.keys(MAIN), ...Object.keys(EXTRA)].map((value) => ({ value, text: MAIN[value]?.title || EXTRA[value].title }));
    return base
      .map((o) => ({ ...o, text: MAIN[o.value]?.title || EXTRA[o.value]?.title || o.text }))
      .filter((o) => MAIN[o.value] || EXTRA[o.value]) // الـ queries اللي ليها شاشة هنا بس
      .filter((o) => o.text.toLowerCase().includes(listSearch.toLowerCase()))
      .sort((a, b) => Number(favs.includes(b.value)) - Number(favs.includes(a.value)));
  }, [opts, listSearch, favs]);

  const showInTable = (m) => {
    setSearch(m.title || "");
    setTab("table");
  };

  return (
    <>
      {!fixedQuery && <PageHeader icon={FileSearch} title={title} subtitle="تقارير تحليلية بالفترة (من – إلى)" fetching={isFetching} />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-0">
          {fixedQuery ? (
            <h2 className="font-black text-sm flex items-center gap-2">
              <FileSearch className="size-4 text-primary" /> {title}
              <span className="text-[11px] font-bold text-muted-foreground">بالفترة (من – إلى)</span>
            </h2>
          ) : (
            <Tabs value={main ? q : ""} onChange={selectQuery} tabs={Object.entries(MAIN).map(([k, d]) => [k, d.title])} />
          )}
        </div>
        {!fixedQuery && (
          <Button variant="outline" onClick={() => setShowList(!showList)}>
            <Star className="size-4" /> كل الـ Queries
          </Button>
        )}
        <Button onClick={() => refetch()} disabled={!!dateError}>
          <RefreshCw className={cn("size-4", isFetching && "animate-spin")} /> تحديث
        </Button>
      </div>

      {showList && !fixedQuery && (
        <Section title="كل الـ Queries">
          <input className={cn(field, "w-full sm:w-64 mb-3")} placeholder="بحث بالاسم..." value={listSearch} onChange={(e) => setListSearch(e.target.value)} />
          <div className="divide-y divide-border/40">
            {allQueries.map((o) => (
              <div key={o.value} className={cn("flex items-center gap-2 py-2", o.value === q && "bg-primary/5")}>
                <button type="button" onClick={() => setFavs(favs.includes(o.value) ? favs.filter((f) => f !== o.value) : [...favs, o.value])} className="cursor-pointer">
                  <Star className={cn("size-4", favs.includes(o.value) ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
                </button>
                <button type="button" onClick={() => selectQuery(o.value)} className="text-xs font-bold text-start flex-1 cursor-pointer hover:text-primary">
                  {o.text}
                </button>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Card className="p-3 sm:p-4 space-y-3">
        <button type="button" onClick={() => setShowFilters(!showFilters)} className="w-full flex items-center gap-2 text-xs font-black text-start cursor-pointer">
          <SlidersHorizontal className="size-4 text-primary" />
          الفلاتر
          {chips.length > 0 && <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px]">{chips.length}</span>}
          <ChevronDown className={cn("size-4 ms-auto transition-transform", showFilters && "rotate-180")} />
        </button>

        {showFilters && (
          <>
            <div className="flex gap-1.5 overflow-x-auto sm:flex-wrap pb-1">
              {DATE_PRESETS.map(([id, label, fn]) => {
                const [a, b] = fn();
                const on = a === filters.date_from && b === filters.date_to;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => set({ date_from: a, date_to: b })}
                    className={cn(
                      "shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border whitespace-nowrap",
                      on ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border/70 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <Labeled label="من تاريخ">
                <input type="date" className={field} value={filters.date_from} onChange={(e) => set({ date_from: e.target.value })} />
              </Labeled>
              <Labeled label="إلى تاريخ">
                <input type="date" className={field} value={filters.date_to} onChange={(e) => set({ date_to: e.target.value })} />
              </Labeled>
              {basic.map((k) => (
                <FilterField key={k} k={k} filters={filters} set={set} opts={opts} />
              ))}
            </div>

            {advanced.length > 0 && (
              <>
                <button type="button" className="text-[11px] font-bold text-primary cursor-pointer" onClick={() => setShowAdv(!showAdv)}>
                  {showAdv ? "إخفاء الفلاتر المتقدمة" : "فلاتر متقدمة"}
                </button>
                {showAdv && (
                  <div className="flex flex-wrap items-end gap-3">
                    {advanced.map((k) => (
                      <FilterField key={k} k={k} filters={filters} set={set} opts={opts} />
                    ))}
                  </div>
                )}
              </>
            )}

            {dateError && <p className="text-xs font-bold text-red-600">{dateError}</p>}

            {chips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {chips.map((c, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted text-[11px] font-bold">
                    {c.text}
                    <button type="button" onClick={c.remove} className="cursor-pointer">
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                <Button variant="ghost" className="h-7" onClick={() => write({ date_from: filters.date_from, date_to: filters.date_to })}>
                  مسح الفلاتر
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      {isError && <ErrorBox error={error} />}

      {isLoading ? (
        <Loading />
      ) : (
        <>
          {cards.length > 0 && (
            <StatGrid>
              {cards.map(([k, label, fmt]) => (
                <Stat key={k} label={label} value={fmt(totals[k])} />
              ))}
            </StatGrid>
          )}

          <Section>
            <Tabs value={active} onChange={setTab} tabs={tabs} />
            <div className="mt-4">
              {!rows.length && active !== "pivot" ? (
                <div className="text-center">
                  <Empty text="لا توجد طلبات بهذه الفلاتر" />
                  {chips.length > 0 && (
                    <Button variant="outline" onClick={() => write({ date_from: filters.date_from, date_to: filters.date_to })}>
                      مسح الفلاتر
                    </Button>
                  )}
                </div>
              ) : active === "table" ? (
                <DataGrid
                  qKey={q}
                  columns={columns}
                  rows={rows}
                  search={search}
                  setSearch={setSearch}
                  onRowClick={main ? setDrawer : undefined}
                  exportName={title}
                />
              ) : active === "map" ? (
                <div className="space-y-2">
                  {Number(totals.without_location) > 0 && (
                    <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                      {fmtNum(totals.without_location)} بدون لوكيشن (مش ظاهرين على الخريطة). {main?.noLocationNote}
                    </p>
                  )}
                  <Suspense fallback={<Loading />}>
                    <QueryMap markers={markers} onShowInTable={showInTable} focusKey={focusKey} />
                  </Suspense>
                </div>
              ) : active === "pivot" ? (
                <div className="space-y-3">
                  {pivotOptions.length > 0 && (
                    <Labeled label="Pivot حسب" className="max-w-56">
                      <select className={cn(field, "w-full")} value={filters.pivot || defaultPivot} onChange={(e) => set({ pivot: e.target.value })}>
                        {pivotOptions.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.text}
                          </option>
                        ))}
                      </select>
                    </Labeled>
                  )}
                  <PivotView pivot={data?.pivot} />
                </div>
              ) : (
                <ChartView chart={data?.chart} data={rows} columns={columns} />
              )}
            </div>
          </Section>
        </>
      )}

      {drawer && main && (
        <RowDrawer
          row={drawer}
          columns={columns}
          def={main}
          body={body}
          onClose={() => setDrawer(null)}
          onMap={(key) => {
            setFocusKey(key);
            setTab("map");
            setDrawer(null);
          }}
        />
      )}
    </>
  );
}
