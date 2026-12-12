import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { analytics } from "@/api/api";
import { Button, Card } from "@/components/ui";
import { Labeled, field } from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { dash, fmtNum, toOptions } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ---------- القيم المكتوبة (number | money | percent) ---------- */
export const fmtTyped = (type, v) => {
  if (v === null || v === undefined || v === "") return "—";
  if (type === "money") return `${fmtNum(v)} ر.س`;
  if (type === "percent") return `${fmtNum(v)}%`;
  if (type === "number") return fmtNum(v);
  return typeof v === "number" ? fmtNum(v) : dash(v);
};
const NUMERIC = new Set(["number", "money", "percent"]);

/** { key|value|id, label|text|name } or plain string → [key, label] */
export const pair = (o) => (typeof o === "object" && o ? [String(o.key ?? o.value ?? o.id), String(o.label ?? o.text ?? o.name ?? o.key ?? o.value)] : [String(o), String(o)]);

/* ---------- الفلاتر (في الـ URL) ---------- */
const ARRAYS = ["kitchen_ids", "category_ids", "menu_ids", "order_statuses"];

export function useAnalyticsFilters() {
  const [sp, setSp] = useSearchParams();

  const filters = useMemo(() => {
    const f = { preset: "this_month" };
    sp.forEach((v, k) => {
      f[k] = ARRAYS.includes(k) ? v.split(",").filter(Boolean) : v;
    });
    if (f.date_from || f.date_to) delete f.preset; // تاريخ يدوي = من غير preset
    return f;
  }, [sp]);

  const setFilters = useCallback(
    (patch) => {
      const next = { ...filters, ...patch };
      if ("preset" in patch && patch.preset) {
        delete next.date_from;
        delete next.date_to;
      } else if ("date_from" in patch || "date_to" in patch) delete next.preset;
      const p = new URLSearchParams();
      Object.entries(next).forEach(([k, v]) => {
        const val = Array.isArray(v) ? v.join(",") : v;
        if (val !== "" && val != null && val !== false) p.set(k, val);
      });
      setSp(p, { replace: true });
    },
    [filters, setSp],
  );
  const reset = useCallback(() => setSp(new URLSearchParams(), { replace: true }), [setSp]);
  return { filters, setFilters, reset };
}

/** الفلاتر → جسم الطلب (الفاضي مبيتبعتش) */
export const filtersBody = (f) => {
  const out = {};
  Object.entries(f).forEach(([k, v]) => {
    if (v === "" || v == null || (Array.isArray(v) && !v.length)) return;
    if (k === "failed_only") out[k] = v === "1" || v === true ? 1 : undefined;
    else if (k === "top") out[k] = Number(v);
    else if (["kitchen_ids", "category_ids", "menu_ids"].includes(k)) out[k] = v.map((x) => (/^\d+$/.test(x) ? Number(x) : x));
    else out[k] = v;
  });
  return out;
};

export const useAnalyticsOptions = () =>
  useQuery({ queryKey: ["analytics-options"], queryFn: () => analytics({ action: "options" }), staleTime: Infinity });

/** كل الردود بترجع { status, message, ... } — الـ options أحيانًا جوه data */
export const optionsOf = (res) => res?.options || res?.data || res || {};

/* ---------- شريط الفلاتر ---------- */
export function AnalyticsFilters({ filters, setFilters, reset, options, applied, extra }) {
  const o = optionsOf(options);
  const sel = (label, key, list, multiKey) => {
    const opts = toOptions(list);
    if (!opts.length) return null;
    const value = multiKey ? filters[key]?.[0] ?? "" : filters[key] ?? "";
    return (
      <Labeled label={label}>
        <select
          className={cn(field, "w-full sm:w-44")}
          value={value}
          onChange={(e) => setFilters({ [key]: multiKey ? (e.target.value ? [e.target.value] : []) : e.target.value })}
        >
          <option value="">الكل</option>
          {opts.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
      </Labeled>
    );
  };
  const presets = toOptions(o.presets);

  return (
    <Card className="p-3 sm:p-4 space-y-3">
      {presets.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto sm:flex-wrap pb-1 sm:pb-0">
          {presets.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setFilters({ preset: p.value })}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border whitespace-nowrap",
                filters.preset === p.value ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border/70 text-muted-foreground hover:text-foreground",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <Labeled label="من تاريخ">
          <input type="date" className={field} value={filters.date_from ?? applied?.date_from ?? ""} onChange={(e) => setFilters({ date_from: e.target.value, date_to: filters.date_to ?? applied?.date_to })} />
        </Labeled>
        <Labeled label="إلى تاريخ">
          <input type="date" className={field} value={filters.date_to ?? applied?.date_to ?? ""} onChange={(e) => setFilters({ date_to: e.target.value, date_from: filters.date_from ?? applied?.date_from })} />
        </Labeled>
        {sel("المطبخ", "kitchen_ids", o.kitchens, true)}
        {sel("التصنيف", "category_ids", o.categories, true)}
        {sel("المنيو", "menu_ids", o.menus, true)}
        {sel("حالة الطلب", "order_statuses", o.order_statuses, true)}
        {sel("القناة", "channel", o.channels)}
        {sel("حالة التسوية", "settlement_status", o.settlement_statuses)}
        {extra}
        <Labeled label="بحث">
          <input className={cn(field, "w-full sm:w-48")} value={filters.search ?? ""} onChange={(e) => setFilters({ search: e.target.value })} placeholder="اكتب للبحث..." />
        </Labeled>
        <Button variant="ghost" onClick={reset} className="sm:ms-auto">
          <RotateCcw className="size-3.5" /> إعادة تعيين
        </Button>
      </div>
    </Card>
  );
}

/* ---------- جدول جاي من الـ API: { columns, rows, total } ---------- */
export function ApiTable({ table, fileName }) {
  const columns = useMemo(
    () =>
      (table?.columns || []).map((c, i) => {
        const col = typeof c === "object" ? c : { key: c, label: c };
        const key = String(col.key ?? col.name ?? i);
        const get = (r) => (Array.isArray(r) ? r[i] : r?.[key]);
        const numeric = NUMERIC.has(col.type);
        return {
          key,
          label: col.label ?? col.title ?? key,
          value: (r) => get(r) ?? "",
          cell: (r) => (col.type ? fmtTyped(col.type, get(r)) : dash(get(r))),
          numeric,
        };
      }),
    [table],
  );
  return <DataTable fileName={fileName} rows={table?.rows || []} columns={columns} />;
}
