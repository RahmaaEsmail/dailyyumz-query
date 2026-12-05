import { useMemo, useState } from "react";
import { Activity, CalendarDays, LayoutDashboard, PieChart, UtensilsCrossed } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section, Tabs } from "@/components/ui";
import { RankChart, ShareBars, TrendChart } from "@/components/charts";
import {
  ALL_SELECTS,
  Highlights,
  METRICS,
  SummaryStats,
  daysToSeries,
  statusBreakdown,
} from "@/components/reportParts";
import { fmtNum, money, nameOf, num } from "@/lib/format";

const TREND_METRICS = ["orders_count", "quantity", "revenue", "margin"];

export default function Overview() {
  const { filters, setFilters, reset } = useUrlFilters();
  const { data, isLoading, isFetching, isError, error } = useApi("report", getReport, {
    ...filters,
    include_orders: "0",
    include_finance: "0",
  });
  const [metric, setMetric] = useState("orders_count");

  const series = useMemo(() => daysToSeries(data?.days), [data]);
  const statuses = useMemo(() => statusBreakdown(data?.days, data?.filterOptions?.order_statuses), [data]);
  const meals = useMemo(
    () => (data?.meals || []).map((m) => ({ label: m.name || m.meal_name, quantity: num(m.quantity), revenue: num(m.revenue) })),
    [data],
  );

  return (
    <>
      <PageHeader icon={LayoutDashboard} title="نظرة عامة" subtitle="ملخص الطلبات والمطابخ والشركات والتوصيل في الفترة المحددة" fetching={isFetching} />
      <FiltersBar filters={filters} setFilters={setFilters} reset={reset} options={data?.filterOptions} selects={ALL_SELECTS} />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <SummaryStats s={data?.summary} />
          <Highlights s={data?.summary} />

          <Section
            title="الاتجاه اليومي"
            icon={Activity}
            actions={<Tabs value={metric} onChange={setMetric} tabs={TREND_METRICS.map((k) => [k, METRICS[k].label])} />}
          >
            <TrendChart data={series} y={metric} metricLabel={METRICS[metric].label} format={METRICS[metric].fmt} />
          </Section>

          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="توزيع حالات الطلبات" icon={PieChart}>
              <ShareBars rows={statuses} />
            </Section>
            <Section title="أكثر 10 وجبات طلبًا" icon={UtensilsCrossed}>
              <RankChart data={meals} value="quantity" metricLabel="الكمية" />
            </Section>
          </div>

          <Section title="تفصيل الأيام" icon={CalendarDays}>
            <DataTable
              fileName="تفصيل_الأيام"
              rows={data?.days || []}
              columns={[
                { key: "date", label: "اليوم", value: (d) => [d.day_name, d.date].filter(Boolean).join(" ") },
                { key: "orders", label: "الطلبات", value: (d) => num(d.orders_count), cell: (d) => fmtNum(d.orders_count), numeric: true },
                { key: "qty", label: "الوجبات", value: (d) => num(d.quantity), cell: (d) => fmtNum(d.quantity), numeric: true },
                { key: "rev", label: "الإيرادات", value: (d) => num(d.revenue), cell: (d) => money(d.revenue), numeric: true },
                { key: "cost", label: "التكلفة", value: (d) => num(d.cost), cell: (d) => money(d.cost), numeric: true },
                { key: "margin", label: "الهامش", value: (d) => num(d.margin), cell: (d) => money(d.margin), numeric: true },
                { key: "k", label: "المطابخ", value: (d) => d.kitchens_count, numeric: true },
                { key: "c", label: "الشركات", value: (d) => d.companies_count, numeric: true },
                { key: "cu", label: "العملاء", value: (d) => d.customers_count, numeric: true },
                { key: "top", label: "أكثر وجبة", value: (d) => nameOf(d.top_meal) },
              ]}
            />
          </Section>
        </>
      )}
    </>
  );
}
