import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Activity, CalendarDays, LayoutDashboard, PieChart, UtensilsCrossed } from "lucide-react";
import { analytics } from "@/api/api";
import { Empty, ErrorBox, Loading, PageHeader, Section, Stat, StatGrid, Tabs } from "@/components/ui";
import { RankChart, ShareBars, TrendChart } from "@/components/charts";
import { ApiTable, AnalyticsFilters, filtersBody, fmtTyped, pair, useAnalyticsFilters, useAnalyticsOptions } from "@/components/analytics";

const TONE = { canceled: "bad", delivered: "good", margin: "good" };
const STATUS_COLORS = { delivered: "#3c7935", received: "#3c7935", canceled: "#dc2626", cancelled: "#dc2626", rejected: "#dc2626", problem: "#d97706", failed: "#d97706" };

export default function Overview() {
  const { filters, setFilters, reset } = useAnalyticsFilters();
  const { data: options } = useAnalyticsOptions();
  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ["analytics-overview", filters],
    queryFn: () => analytics({ action: "overview", ...filtersBody(filters) }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const [metric, setMetric] = useState(null);

  const trendMetrics = (data?.trend?.metrics || []).map(pair);
  const activeMetric = trendMetrics.some(([k]) => k === metric) ? metric : trendMetrics[0]?.[0];
  const metricLabel = trendMetrics.find(([k]) => k === activeMetric)?.[1] || "";
  const kpis = data?.kpis || [];
  const trend = useMemo(() => (data?.trend?.data || []).map((d) => ({ ...d, label: String(d.date || "").slice(5) })), [data]);
  const statuses = (data?.statuses || []).map((s) => ({ label: s.name, value: s.value, color: STATUS_COLORS[s.key] }));
  const meals = (data?.top_meals || []).map((m) => ({ label: m.name, value: Number(m.value) || 0 }));
  const noData = !isLoading && (!kpis.length || Number(kpis[0]?.value) === 0);

  return (
    <>
      <PageHeader icon={LayoutDashboard} title="نظرة عامة" subtitle="ملخص الطلبات والمطابخ والشركات والتوصيل في الفترة المحددة" fetching={isFetching} />
      <AnalyticsFilters filters={filters} setFilters={setFilters} reset={reset} options={options} applied={data?.filters_applied} />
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
                title="الاتجاه اليومي"
                icon={Activity}
                actions={trendMetrics.length > 0 && <Tabs value={activeMetric} onChange={setMetric} tabs={trendMetrics} />}
              >
                <TrendChart data={trend} y={activeMetric} metricLabel={metricLabel} />
              </Section>

              <div className="grid lg:grid-cols-2 gap-5">
                <Section title="توزيع حالات الطلبات" icon={PieChart}>
                  <ShareBars rows={statuses} />
                </Section>
                <Section title="أكثر 10 وجبات طلبًا" icon={UtensilsCrossed}>
                  <RankChart data={meals} value="value" metricLabel="الكمية" />
                </Section>
              </div>

              <Section title="تفصيل الأيام" icon={CalendarDays}>
                <ApiTable table={data?.days} fileName="تفصيل_الأيام" />
              </Section>
            </>
          )}
        </>
      )}
    </>
  );
}
