import { useMemo } from "react";
import { BarChart3, Layers, Table2, UtensilsCrossed } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section, Tabs } from "@/components/ui";
import { RankChart } from "@/components/charts";
import { METRICS, SummaryStats, groupsToRows, pickSelects } from "@/components/reportParts";
import { fmtNum, money, nameOf, num } from "@/lib/format";

const COLUMNS = [
  { key: "name", label: "الوجبة", value: (m) => m.label },
  { key: "code", label: "الكود", value: (m) => m.code },
  { key: "cat", label: "التصنيف", value: (m) => m.category },
  { key: "kitchen", label: "المطبخ", value: (m) => m.kitchen },
  { key: "qty", label: "الكمية", value: (m) => m.quantity, cell: (m) => fmtNum(m.quantity), numeric: true },
  { key: "orders", label: "الطلبات", value: (m) => m.orders_count, cell: (m) => fmtNum(m.orders_count), numeric: true },
  { key: "canceled", label: "ملغي", value: (m) => m.canceled_count, cell: (m) => fmtNum(m.canceled_count), numeric: true },
  { key: "rev", label: "الإيرادات", value: (m) => m.revenue, cell: (m) => money(m.revenue), numeric: true },
  { key: "cost", label: "التكلفة", value: (m) => m.cost, cell: (m) => money(m.cost), numeric: true },
  { key: "margin", label: "الهامش", value: (m) => m.margin, cell: (m) => money(m.margin), numeric: true },
  { key: "complaints", label: "الشكاوى", value: (m) => m.complaints_count, numeric: true },
  { key: "days", label: "أيام الطلب", value: (m) => m.days_count, numeric: true },
  { key: "avg", label: "متوسط / يوم", value: (m) => m.avg_per_day, numeric: true },
];

export default function Meals() {
  const { filters, setFilters, reset } = useUrlFilters({ metric: "quantity" });
  const metric = METRICS[filters.metric] ? filters.metric : "quantity";
  const params = { ...filters, group_by: "category", include_orders: "0", include_finance: "0" };
  delete params.metric;
  const { data, isLoading, isFetching, isError, error } = useApi("report", getReport, params);

  const meals = useMemo(
    () =>
      (data?.meals || []).map((m) => ({
        ...m,
        label: m.name || m.meal_name,
        category: m.category_name,
        kitchen: m.kitchen_name || nameOf(m.kitchen),
        quantity: num(m.quantity),
        orders_count: num(m.orders_count),
        canceled_count: num(m.canceled_count ?? m.status_counts?.canceled),
        revenue: num(m.revenue),
        cost: num(m.cost),
        margin: num(m.margin),
        complaints_count: num(m.complaints_count),
      })),
    [data],
  );
  const categories = useMemo(() => groupsToRows(data?.groups), [data]);
  const tabs = ["quantity", "orders_count", "revenue", "margin", "complaints_count"].map((k) => [k, METRICS[k].label]);

  return (
    <>
      <PageHeader icon={UtensilsCrossed} title="إحصائيات الوجبات" subtitle="أكثر الوجبات طلبًا وربحًا وشكاوى، وأداء التصنيفات" fetching={isFetching} />
      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        options={data?.filterOptions}
        selects={pickSelects("kitchen_id", "category_id", "menu_id", "package_id", "company_id", "order_status")}
      />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <SummaryStats s={data?.summary} compact />
          <Section title="ترتيب الوجبات" icon={BarChart3} actions={<Tabs value={metric} onChange={(m) => setFilters({ metric: m })} tabs={tabs} />}>
            <RankChart data={meals} value={metric} metricLabel={METRICS[metric].label} format={METRICS[metric].fmt} limit={15} />
          </Section>
          <Section title="حسب التصنيف" icon={Layers}>
            <RankChart data={categories} value={metric} metricLabel={METRICS[metric].label} format={METRICS[metric].fmt} />
          </Section>
          <Section title="جدول الوجبات" icon={Table2}>
            <DataTable fileName="الوجبات" rows={meals} columns={COLUMNS} />
          </Section>
        </>
      )}
    </>
  );
}
