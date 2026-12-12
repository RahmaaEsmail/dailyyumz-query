import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BarChart3, Table2 } from "lucide-react";
import { analytics } from "@/api/api";
import { Labeled, field } from "@/components/FiltersBar";
import { Empty, ErrorBox, Loading, PageHeader, Section, Stat, StatGrid, Tabs } from "@/components/ui";
import { RankChart } from "@/components/charts";
import { ApiTable, AnalyticsFilters, filtersBody, fmtTyped, pair, useAnalyticsFilters, useAnalyticsOptions, optionsOf } from "@/components/analytics";
import { toOptions } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONE = { canceled: "bad", delivered: "good", margin: "good" };

/**
 * صفحة ترتيب + جدول من analytics.php
 * explorer=true  → action "explore" (المستخدم يختار التجميع والمقياس)
 * explorer=false → action "page" + page (تابات المقياس من chart_metrics)
 */
export default function AnalyticsPage({ page, explorer = false, icon, title, subtitle, children }) {
  const { filters, setFilters, reset } = useAnalyticsFilters();
  const { data: options } = useAnalyticsOptions();
  const o = optionsOf(options);

  const req = {
    action: explorer ? "explore" : "page",
    ...(explorer ? { group_by: filters.group_by || "kitchen", top: filters.top || 10 } : { page }),
    metric: filters.metric || "orders",
    ...filtersBody(filters),
  };
  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ["analytics-page", req],
    queryFn: () => analytics(req),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const kpis = data?.kpis || [];
  const ranking = (data?.ranking || []).map((r) => ({ label: r.name, value: Number(r.value) || 0 }));
  const metricType = data?.metric_type || "number";
  const chartMetrics = (data?.chart_metrics || []).map(pair);
  const noData = !isLoading && (!kpis.length || Number(kpis[0]?.value) === 0);

  const sel = (label, key, list, def) => {
    const opts = toOptions(list);
    if (!opts.length) return null;
    return (
      <Labeled label={label}>
        <select className={cn(field, "w-full sm:w-44")} value={filters[key] ?? def ?? ""} onChange={(e) => setFilters({ [key]: e.target.value })}>
          {opts.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
      </Labeled>
    );
  };

  const extra = explorer ? (
    <>
      {sel("تجميع حسب", "group_by", o.group_by, "kitchen")}
      {sel("المقياس", "metric", o.metrics, "orders")}
      {sel("عدد النتائج في الرسم", "top", o.tops, "10")}
      <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer h-9 self-end">
        <input type="checkbox" checked={filters.failed_only === "1"} onChange={(e) => setFilters({ failed_only: e.target.checked ? "1" : "" })} />
        الطلبات الفاشلة فقط
      </label>
    </>
  ) : null;

  return (
    <>
      <PageHeader icon={icon} title={title} subtitle={subtitle} fetching={isFetching} />
      <AnalyticsFilters filters={filters} setFilters={setFilters} reset={reset} options={options} applied={data?.filters_applied} extra={extra} />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <StatGrid>
            {kpis.map((k) => (
              <Stat key={k.key} label={k.label} value={fmtTyped(k.type, k.value)} tone={TONE[k.key]} />
            ))}
          </StatGrid>
          {noData ? (
            <Empty text="لا توجد بيانات للفلاتر المحددة" />
          ) : (
            <>
              <Section
                title={data?.title || "الترتيب"}
                icon={BarChart3}
                actions={!explorer && chartMetrics.length > 0 && <Tabs value={filters.metric || chartMetrics[0][0]} onChange={(m) => setFilters({ metric: m })} tabs={chartMetrics} />}
              >
                <RankChart data={ranking} value="value" metricLabel={data?.title || ""} format={(v) => fmtTyped(metricType, v)} limit={Number(filters.top) || 50} />
              </Section>
              <Section title={data?.table_title || "الجدول"} icon={Table2}>
                <ApiTable table={data?.table} fileName={data?.table_title || "جدول"} />
              </Section>
            </>
          )}
        </>
      )}
      {children}
    </>
  );
}
