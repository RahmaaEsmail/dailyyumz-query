import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { analytics } from "@/api/api";
import { Button, Card, ErrorBox, Modal, Section } from "@/components/ui";
import { Labeled, field } from "@/components/FiltersBar";
import { RankChart, TrendChart } from "@/components/charts";
import { ApiTable, filtersBody, fmtTyped, optionsOf, pair, useAnalyticsFilters, useAnalyticsOptions } from "@/components/analytics";
import { cn } from "@/lib/utils";

/** مسار الصفحة → اسم الصفحة عند الباك */
export const WIDGET_PAGES = { "/": "overview", "/explorer": "explorer", "/kitchens": "kitchens" };

/** شكل `data` حسب نوع الإحصائية: kpi / ranking / trend / table */
function WidgetBody({ type, data }) {
  if (type === "kpi")
    return <p className="text-3xl sm:text-4xl font-black tabular-nums py-3">{fmtTyped(data?.type, data?.value)}</p>;
  if (type === "ranking")
    return <RankChart data={(data || []).map((r) => ({ label: r.name, value: Number(r.value) || 0 }))} value="value" metricLabel="" limit={50} />;
  if (type === "trend")
    return <TrendChart data={(data || []).map((d) => ({ label: String(d.date).slice(5), value: Number(d.value) || 0 }))} y="value" metricLabel="" height={220} />;
  return <ApiTable table={data} fileName="إحصائية" />;
}

function Widget({ w, filters, onEdit, onDelete }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["analytics-widget", w.widget_id, filters],
    queryFn: () => analytics({ action: "widget_data", widget_id: w.widget_id, ...filtersBody(filters) }),
    staleTime: 60_000,
  });
  return (
    <Section
      className={cn(w.widget_type === "table" && "lg:col-span-2")}
      title={w.title}
      actions={
        <div className="flex items-center gap-1">
          <button type="button" onClick={onEdit} title="تعديل" className="p-2 rounded-lg cursor-pointer text-muted-foreground hover:bg-muted hover:text-foreground">
            <Pencil className="size-4" />
          </button>
          <button type="button" onClick={onDelete} title="حذف" className="p-2 rounded-lg cursor-pointer text-muted-foreground hover:bg-muted hover:text-red-600">
            <Trash2 className="size-4" />
          </button>
        </div>
      }
    >
      {isError ? <ErrorBox error={error} /> : isLoading ? <div className="h-24 rounded-xl bg-muted/50 animate-pulse" /> : <WidgetBody type={w.widget_type} data={data?.data} />}
    </Section>
  );
}

function WidgetForm({ initial, page, filters, onClose, onSaved }) {
  const { data: options } = useAnalyticsOptions();
  const o = optionsOf(options);
  const [w, setW] = useState(initial);
  const cfg = w.config || {};
  const set = (patch) => setW((p) => ({ ...p, ...patch }));
  const setCfg = (patch) => setW((p) => ({ ...p, config: { ...p.config, ...patch } }));
  const needsGroup = w.widget_type === "ranking" || w.widget_type === "table";

  const select = (value, onChange, list) => (
    <select className={cn(field, "w-full")} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      {(list || []).map(pair).map(([k, l]) => (
        <option key={k} value={k}>
          {l}
        </option>
      ))}
    </select>
  );

  // معاينة قبل الحفظ
  const preview = useQuery({
    queryKey: ["analytics-widget-preview", w.widget_type, cfg, filters],
    queryFn: () => analytics({ action: "widget_data", widget_type: w.widget_type, config: cfg, ...filtersBody(filters) }),
    enabled: !!w.widget_type,
  });

  const save = useMutation({
    mutationFn: () => analytics({ action: "widget_save", page, ...(w.widget_id ? { widget_id: w.widget_id } : {}), title: w.title, widget_type: w.widget_type, config: cfg }),
    onSuccess: onSaved,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={w.widget_id ? "تعديل الإحصائية" : "إضافة إحصائية"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !w.title.trim()}>
            حفظ
          </Button>
        </>
      }
    >
      <Labeled label="العنوان">
        <input className={cn(field, "w-full")} value={w.title} onChange={(e) => set({ title: e.target.value })} placeholder="مثال: إيراد المطابخ" />
      </Labeled>
      <div className="grid grid-cols-2 gap-3">
        <Labeled label="النوع">{select(w.widget_type, (v) => set({ widget_type: v }), o.widget_types)}</Labeled>
        <Labeled label="المقياس">{select(cfg.metric, (v) => setCfg({ metric: v }), o.metrics)}</Labeled>
        {needsGroup && <Labeled label="التجميع حسب">{select(cfg.group_by, (v) => setCfg({ group_by: v }), o.group_by)}</Labeled>}
        {w.widget_type === "ranking" && <Labeled label="عدد النتائج">{select(cfg.top, (v) => setCfg({ top: Number(v) }), o.tops)}</Labeled>}
      </div>
      {save.isError && <ErrorBox error={save.error} />}
      <div className="rounded-xl bg-muted/40 p-3">
        <p className="text-[10px] font-bold text-muted-foreground mb-2">معاينة</p>
        {preview.isError ? <ErrorBox error={preview.error} /> : preview.isLoading ? <div className="h-16 animate-pulse" /> : <WidgetBody type={w.widget_type} data={preview.data?.data} />}
      </div>
    </Modal>
  );
}

/** «إحصائياتي في هذه الصفحة» — محفوظة على السيرفر لصفحات: نظرة عامة / استعلام مخصص / المطابخ */
export default function AnalyticsWidgets({ page }) {
  const qc = useQueryClient();
  const { filters } = useAnalyticsFilters();
  const [editing, setEditing] = useState(null);
  const list = useQuery({ queryKey: ["analytics-widgets", page], queryFn: () => analytics({ action: "widgets_list", page }) });
  const widgets = list.data?.data || [];
  const refresh = () => qc.invalidateQueries({ queryKey: ["analytics-widgets", page] });

  const remove = useMutation({ mutationFn: (id) => analytics({ action: "widget_delete", widget_id: id }), onSuccess: refresh });
  const blank = () => ({ title: "", widget_type: "kpi", config: { metric: "orders", group_by: "kitchen", top: 5 } });

  return (
    <>
      <Card className="p-3 sm:p-4 border-dashed border-primary/40 bg-primary/[0.03]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Sparkles className="size-5 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-black">إحصائياتي في هذه الصفحة</p>
              <p className="text-[11px] text-muted-foreground">
                {widgets.length ? `${widgets.length} إحصائية مضافة — بتتحدث تلقائيًا مع فلاتر الصفحة` : "أضف أي إحصائية تريدها وستُحفظ لهذه الصفحة"}
              </p>
            </div>
          </div>
          <Button onClick={() => setEditing(blank())} className="w-full sm:w-auto">
            <Plus className="size-4" /> إضافة إحصائية
          </Button>
        </div>
      </Card>

      {list.isError && <ErrorBox error={list.error} />}
      {widgets.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          {widgets.map((w) => (
            <Widget
              key={w.widget_id}
              w={w}
              filters={filters}
              onEdit={() => setEditing({ widget_id: w.widget_id, title: w.title, widget_type: w.widget_type, config: w.config || {} })}
              onDelete={() => window.confirm("حذف هذه الإحصائية من الصفحة؟") && remove.mutate(w.widget_id)}
            />
          ))}
        </div>
      )}

      {editing && (
        <WidgetForm
          initial={editing}
          page={page}
          filters={filters}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </>
  );
}
