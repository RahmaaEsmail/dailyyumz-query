import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Hash, LineChart, ListOrdered, Pencil, Plus, Sparkles, Table2, Trash2 } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi } from "@/hooks/useFilters";
import { Button, Card, ErrorBox, Modal, Section } from "@/components/ui";
import { Labeled, field } from "@/components/FiltersBar";
import { RankChart, TrendChart } from "@/components/charts";
import DataTable from "@/components/DataTable";
import { GROUP_COLUMNS, GROUP_LABELS, METRICS, REPORT_SELECTS, daysToSeries, groupsToRows } from "@/components/reportParts";
import { DATE_PRESETS, defaultRange, fmtNum, money, nameOf, pct, toOptions } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* What a user-made statistic can be                                   */
/* ------------------------------------------------------------------ */

const TYPES = [
  ["kpi", "رقم واحد", Hash, "قيمة إجمالية واحدة (مثل: إجمالي الإيرادات)"],
  ["rank", "ترتيب (أعمدة)", ListOrdered, "أعلى العناصر حسب مقياس (مثل: أكثر 10 مطابخ طلبات)"],
  ["trend", "اتجاه يومي", LineChart, "تغيّر المقياس يومًا بيوم خلال الفترة"],
  ["table", "جدول", Table2, "جدول كامل لكل العناصر بكل المقاييس"],
];
const TYPE_ICON = Object.fromEntries(TYPES.map(([k, , I]) => [k, I]));

// KPI can also use summary-only numbers
const KPI_METRICS = {
  ...METRICS,
  delivery_rate: { label: "نسبة التسليم", fmt: pct },
  avg_order_value: { label: "متوسط قيمة الطلب", fmt: money },
  avg_orders_per_day: { label: "متوسط الطلبات / يوم", fmt: fmtNum },
  kitchens_count: { label: "عدد المطابخ", fmt: fmtNum },
  companies_count: { label: "عدد الشركات", fmt: fmtNum },
  days_count: { label: "عدد الأيام", fmt: fmtNum },
};
const TREND_METRICS = ["orders_count", "quantity", "revenue", "cost", "margin"];
const metricsFor = (type) =>
  type === "kpi" ? KPI_METRICS : type === "trend" ? Object.fromEntries(TREND_METRICS.map((k) => [k, METRICS[k]])) : METRICS;

// URL filters reports.php understands (other pages' own filters are ignored)
const REPORT_KEYS = ["date_from", "date_to", "search", "failed_only", ...Object.keys(REPORT_SELECTS)];
// fixed filters a statistic can carry
const FIXED_FILTERS = ["kitchen_id", "company_id", "category_id", "zone_id", "courier_id", "org_id", "order_status", "channel"];

const NEW_WIDGET = () => ({
  id: `w${Date.now()}`,
  title: "",
  type: "rank",
  metric: "orders_count",
  group_by: "kitchen",
  top: 10,
  period: "page",
  filters: {},
  width: "half",
});

/* ------------------------------------------------------------------ */
/* Saved per page in localStorage                                      */
/* ------------------------------------------------------------------ */

const STORE = "QD_CUSTOM_STATS";
const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}");
  } catch {
    return {};
  }
};

function useWidgets(pageKey) {
  const [list, setList] = useState(() => readAll()[pageKey] || []);
  useEffect(() => {
    const all = readAll();
    if (list.length) all[pageKey] = list;
    else delete all[pageKey];
    localStorage.setItem(STORE, JSON.stringify(all));
  }, [list, pageKey]);
  return [list, setList];
}

/** Text under the title: metric · grouping · period · fixed filters */
const describe = (w) => {
  const m = metricsFor(w.type)[w.metric]?.label;
  const parts = [m];
  if (w.type === "rank") parts.push(`حسب ${GROUP_LABELS[w.group_by]}`, `أعلى ${w.top}`);
  if (w.type === "table") parts.splice(0, 1, `حسب ${GROUP_LABELS[w.group_by]}`);
  parts.push(w.period === "page" ? "فترة الصفحة" : DATE_PRESETS.find((p) => p[0] === w.period)?.[1]);
  const fixed = Object.values(w.filters || {}).filter(Boolean).length;
  if (fixed) parts.push(`${fixed} فلتر ثابت`);
  return parts.filter(Boolean).join(" · ");
};

/* ------------------------------------------------------------------ */

export default function CustomStats({ pageKey }) {
  const [params] = useSearchParams();
  const [widgets, setWidgets] = useWidgets(pageKey);
  const [editing, setEditing] = useState(null); // widget being added / edited

  // the page's report filters, with the default month when the URL has no dates
  const pageFilters = useMemo(() => {
    const [from, to] = defaultRange();
    const out = { date_from: from, date_to: to };
    REPORT_KEYS.forEach((k) => params.get(k) && (out[k] = params.get(k)));
    return out;
  }, [params]);

  const save = (w) => {
    setWidgets((list) => (list.some((x) => x.id === w.id) ? list.map((x) => (x.id === w.id ? w : x)) : [...list, w]));
    setEditing(null);
  };
  const remove = (id) => window.confirm("حذف هذه الإحصائية من الصفحة؟") && setWidgets((l) => l.filter((x) => x.id !== id));
  const move = (i, d) =>
    setWidgets((l) => {
      const n = [...l];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  return (
    <>
      <Card className="p-3 sm:p-4 border-dashed border-primary/40 bg-primary/[0.03]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Sparkles className="size-5 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-black">إحصائياتي في هذه الصفحة</p>
              <p className="text-[11px] text-muted-foreground">
                {widgets.length
                  ? `${widgets.length} إحصائية مضافة — بتتحدث تلقائيًا مع فلاتر الصفحة`
                  : "أضف أي إحصائية تريدها (رقم، ترتيب، اتجاه يومي، جدول) وستُحفظ لهذه الصفحة"}
              </p>
            </div>
          </div>
          <Button onClick={() => setEditing(NEW_WIDGET())} className="w-full sm:w-auto">
            <Plus className="size-4" /> إضافة إحصائية
          </Button>
        </div>
      </Card>

      {widgets.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          {widgets.map((w, i) => (
            <Widget
              key={w.id}
              w={w}
              pageFilters={pageFilters}
              onEdit={() => setEditing(w)}
              onDelete={() => remove(w.id)}
              onUp={i > 0 ? () => move(i, -1) : null}
              onDown={i < widgets.length - 1 ? () => move(i, 1) : null}
            />
          ))}
        </div>
      )}

      {editing && <WidgetForm initial={editing} pageFilters={pageFilters} onSave={save} onClose={() => setEditing(null)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* One statistic                                                       */
/* ------------------------------------------------------------------ */

const widgetParams = (w, pageFilters) => {
  const out = { ...pageFilters };
  if (w.period !== "page") {
    const [date_from, date_to] = DATE_PRESETS.find((p) => p[0] === w.period)?.[2]() || [];
    Object.assign(out, { date_from, date_to });
  }
  Object.entries(w.filters || {}).forEach(([k, v]) => v && (out[k] = v));
  out.group_by = w.type === "rank" || w.type === "table" ? w.group_by : "none";
  out.include_orders = "0";
  out.include_finance = "0";
  return out;
};

function Widget({ w, pageFilters, onEdit, onDelete, onUp, onDown }) {
  const { data, isLoading, isError, error } = useApi("report", getReport, widgetParams(w, pageFilters));
  const metric = metricsFor(w.type)[w.metric] || METRICS.orders_count;
  const Icon = TYPE_ICON[w.type];
  const title = w.title || (w.type === "table" ? `جدول ${GROUP_LABELS[w.group_by]}` : metric.label);

  const actions = (
    <div className="flex items-center gap-1">
      {onUp && <IconBtn onClick={onUp} label="تحريك لأعلى" icon={ArrowUp} />}
      {onDown && <IconBtn onClick={onDown} label="تحريك لأسفل" icon={ArrowDown} />}
      <IconBtn onClick={onEdit} label="تعديل" icon={Pencil} />
      <IconBtn onClick={onDelete} label="حذف" icon={Trash2} danger />
    </div>
  );

  let body;
  if (isError) body = <ErrorBox error={error} />;
  else if (isLoading) body = <div className="h-24 rounded-xl bg-muted/50 animate-pulse" />;
  else if (w.type === "kpi") {
    const v = data?.summary?.[w.metric];
    body = (
      <p className="text-3xl sm:text-4xl font-black tabular-nums py-3">
        {v === undefined || v === null ? "—" : typeof v === "object" ? nameOf(v) : metric.fmt(v)}
      </p>
    );
  } else if (w.type === "trend")
    body = <TrendChart data={daysToSeries(data?.days)} y={w.metric} metricLabel={metric.label} format={metric.fmt} height={220} />;
  else if (w.type === "rank")
    body = <RankChart data={groupsToRows(data?.groups)} value={w.metric} metricLabel={metric.label} format={metric.fmt} limit={Number(w.top) || 10} />;
  else body = <DataTable fileName={title} rows={groupsToRows(data?.groups)} columns={GROUP_COLUMNS(GROUP_LABELS[w.group_by])} pageSize={8} />;

  return (
    <Section
      className={cn((w.width === "full" || w.type === "table") && "lg:col-span-2")}
      title={
        <span className="flex items-center gap-1.5">
          {title}
        </span>
      }
      icon={Icon}
      actions={actions}
    >
      <p className="text-[11px] text-muted-foreground -mt-1.5 mb-2">{describe(w)}</p>
      {body}
    </Section>
  );
}

const IconBtn = ({ onClick, label, icon: I, danger }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={cn(
      "p-2 rounded-lg cursor-pointer text-muted-foreground hover:bg-muted",
      danger ? "hover:text-red-600" : "hover:text-foreground",
    )}
  >
    <I className="size-4" />
  </button>
);

/* ------------------------------------------------------------------ */
/* Add / edit form                                                     */
/* ------------------------------------------------------------------ */

function WidgetForm({ initial, pageFilters, onSave, onClose }) {
  const [w, setW] = useState(initial);
  const set = (patch) => setW((p) => ({ ...p, ...patch }));
  const isNew = !initial.title && !initial._saved;

  // choices for the fixed filters come from the API (same period as the page)
  const { data } = useApi("report", getReport, { ...pageFilters, group_by: "none", include_orders: "0", include_finance: "0" });
  const options = data?.filterOptions || {};

  const metrics = metricsFor(w.type);
  // keep the metric valid when the type changes
  useEffect(() => {
    if (!metrics[w.metric]) set({ metric: "orders_count" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.type]);

  const needsGroup = w.type === "rank" || w.type === "table";

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "إضافة إحصائية" : "تعديل الإحصائية"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={() => onSave({ ...w, _saved: true })}>حفظ</Button>
        </>
      }
    >
      <Labeled label="العنوان (اختياري)">
        <input
          className={cn(field, "w-full")}
          value={w.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="مثال: أكثر المطابخ إيرادًا هذا الشهر"
        />
      </Labeled>

      <div className="space-y-1.5">
        <p className="text-[10px] font-bold text-muted-foreground">نوع الإحصائية</p>
        <div className="grid grid-cols-2 gap-2">
          {TYPES.map(([k, label, I, hint]) => (
            <button
              key={k}
              type="button"
              onClick={() => set({ type: k })}
              className={cn(
                "text-start rounded-xl border p-2.5 cursor-pointer transition-colors",
                w.type === k ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
              )}
            >
              <span className="flex items-center gap-1.5 text-xs font-black">
                <I className={cn("size-4", w.type === k ? "text-primary" : "text-muted-foreground")} />
                {label}
              </span>
              <span className="block text-[10px] text-muted-foreground mt-1 leading-relaxed">{hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {w.type !== "table" && (
          <Labeled label="المقياس">
            <select className={cn(field, "w-full")} value={w.metric} onChange={(e) => set({ metric: e.target.value })}>
              {Object.entries(metrics).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label}
                </option>
              ))}
            </select>
          </Labeled>
        )}
        {needsGroup && (
          <Labeled label="التجميع حسب">
            <select className={cn(field, "w-full")} value={w.group_by} onChange={(e) => set({ group_by: e.target.value })}>
              {Object.entries(GROUP_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </Labeled>
        )}
        {w.type === "rank" && (
          <Labeled label="عدد النتائج">
            <select className={cn(field, "w-full")} value={w.top} onChange={(e) => set({ top: Number(e.target.value) })}>
              {[5, 10, 15, 20, 30].map((n) => (
                <option key={n} value={n}>
                  أعلى {n}
                </option>
              ))}
            </select>
          </Labeled>
        )}
        <Labeled label="الفترة">
          <select className={cn(field, "w-full")} value={w.period} onChange={(e) => set({ period: e.target.value })}>
            <option value="page">نفس فترة الصفحة</option>
            {DATE_PRESETS.map(([id, label]) => (
              <option key={id} value={id}>
                {label} (ثابتة)
              </option>
            ))}
          </select>
        </Labeled>
        {w.type !== "table" && (
          <Labeled label="العرض">
            <select className={cn(field, "w-full")} value={w.width} onChange={(e) => set({ width: e.target.value })}>
              <option value="half">نصف العرض</option>
              <option value="full">العرض الكامل</option>
            </select>
          </Labeled>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-[10px] font-bold text-muted-foreground">
          فلاتر ثابتة لهذه الإحصائية فقط (اختياري — تُطبّق فوق فلاتر الصفحة)
        </p>
        <div className="grid grid-cols-2 gap-3">
          {FIXED_FILTERS.map((k) => {
            const [, label, optKey] = REPORT_SELECTS[k];
            const opts = toOptions(options[optKey]);
            if (!opts.length && !w.filters?.[k]) return null;
            return (
              <Labeled key={k} label={label}>
                <select
                  className={cn(field, "w-full")}
                  value={w.filters?.[k] || ""}
                  onChange={(e) => set({ filters: { ...w.filters, [k]: e.target.value } })}
                >
                  <option value="">الكل</option>
                  {opts.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Labeled>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground rounded-xl bg-muted/50 p-2.5">معاينة: {describe(w)}</p>
    </Modal>
  );
}
