import { Suspense, lazy, useMemo } from "react";
import { cn } from "@/lib/utils";
import { BarChart3, Table2 } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar, { Labeled, field } from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section, Tabs } from "@/components/ui";
import { RankChart } from "@/components/charts";
import {
  ALL_SELECTS,
  GROUP_COLUMNS,
  GROUP_LABELS,
  METRICS,
  SummaryStats,
  groupsToRows,
  pickSelects,
} from "@/components/reportParts";

const QueryReport = lazy(() => import("@/pages/Queries").then((m) => ({ default: m.QueryReport })));

const RANK_METRICS = ["orders_count", "quantity", "revenue", "margin", "delivered_count", "canceled_count", "complaints_count"];

/**
 * Statistics of one dimension (kitchens, companies, customers, zones ...): reports.php with group_by.
 * selectable = the user picks the dimension (custom query page).
 * report = queries.php report shown under the stats (map / zone / shift / pivot) — "kitchens" | "couriers" | "companies".
 */
export default function GroupPage({ dim, title, subtitle, icon, selects, selectable = false, report }) {
  const { filters, setFilters, reset } = useUrlFilters({ group_by: dim, metric: "orders_count", top: "10" });
  const groupBy = selectable ? filters.group_by : dim;
  const metric = METRICS[filters.metric] ? filters.metric : "orders_count";

  const params = { ...filters, group_by: groupBy, include_orders: "0", include_finance: "0" };
  delete params.metric;
  delete params.top;
  const { data, isLoading, isFetching, isError, error } = useApi("report", getReport, params);

  const rows = useMemo(() => groupsToRows(data?.groups), [data]);
  const dimLabel = GROUP_LABELS[groupBy] || "المجموعة";
  const columns = useMemo(() => GROUP_COLUMNS(dimLabel), [dimLabel]);

  const controls = selectable ? (
    <>
      <Labeled label="تجميع حسب">
        <select className={cn(field, "w-full sm:w-auto")} value={groupBy} onChange={(e) => setFilters({ group_by: e.target.value })}>
          {Object.entries(GROUP_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="المقياس">
        <select className={cn(field, "w-full sm:w-auto")} value={metric} onChange={(e) => setFilters({ metric: e.target.value })}>
          {Object.entries(METRICS).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="عدد النتائج في الرسم">
        <select className={cn(field, "w-full sm:w-auto")} value={filters.top} onChange={(e) => setFilters({ top: e.target.value })}>
          {["5", "10", "20", "30"].map((n) => (
            <option key={n} value={n}>
              أعلى {n}
            </option>
          ))}
        </select>
      </Labeled>
      <label className="col-span-2 flex items-center gap-1.5 text-xs font-bold cursor-pointer pb-2">
        <input
          type="checkbox"
          checked={filters.failed_only === "1"}
          onChange={(e) => setFilters({ failed_only: e.target.checked ? "1" : "" })}
        />
        الطلبات الفاشلة فقط
      </label>
    </>
  ) : null;

  return (
    <>
      <PageHeader icon={icon} title={title} subtitle={subtitle} fetching={isFetching} />
      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        options={data?.filterOptions}
        selects={selects ? pickSelects(...selects) : ALL_SELECTS}
        extra={controls}
      />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <SummaryStats s={data?.summary} compact />
          <Section
            title={`ترتيب ${dimLabel} حسب ${METRICS[metric].label}`}
            icon={BarChart3}
            actions={
              !selectable && (
                <Tabs
                  value={metric}
                  onChange={(m) => setFilters({ metric: m })}
                  tabs={RANK_METRICS.slice(0, 4).map((k) => [k, METRICS[k].label])}
                />
              )
            }
          >
            <RankChart data={rows} value={metric} metricLabel={METRICS[metric].label} format={METRICS[metric].fmt} limit={Number(filters.top) || 10} />
          </Section>
          <Section title={`جدول ${dimLabel}`} icon={Table2}>
            <DataTable fileName={`إحصائيات_${dimLabel}`} rows={rows} columns={columns} />
          </Section>
        </>
      )}
      {report && (
        <Suspense fallback={<Loading />}>
          <QueryReport fixedQuery={report} />
        </Suspense>
      )}
    </>
  );
}
