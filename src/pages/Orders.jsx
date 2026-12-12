import { useMemo } from "react";
import { Activity, ClipboardList, PieChart, Radio, Table2 } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section } from "@/components/ui";
import { ShareBars, TrendChart } from "@/components/charts";
import { ALL_SELECTS, SummaryStats, daysToSeries, statusBreakdown } from "@/components/reportParts";
import { money, nameOf, num } from "@/lib/format";

const countBy = (rows, fn) => {
  const m = {};
  rows.forEach((r) => {
    const k = fn(r) || "غير محدد";
    m[k] = (m[k] || 0) + 1;
  });
  return Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));
};

const COLUMNS = [
  { key: "code", label: "رقم الطلب", value: (o) => o.code },
  { key: "date", label: "التاريخ", value: (o) => [o.delivery_date, String(o.delivery_time || "").slice(0, 5)].filter(Boolean).join(" ") },
  { key: "status", label: "الحالة", value: (o) => o.status_text },
  { key: "channel", label: "القناة", value: (o) => o.channel_text },
  {
    key: "ptype",
    label: "نوع المنتج",
    value: (o) => o.product_type_text,
    cell: (o) => (o.product_type_text ? <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold whitespace-nowrap">{o.product_type_text}</span> : "—"),
  },
  { key: "recipient", label: "المستلم", value: (o) => nameOf(o.recipient) },
  { key: "meal", label: "الوجبة", value: (o) => nameOf(o.meal) },
  { key: "kitchen", label: "المطبخ", value: (o) => nameOf(o.kitchen) },
  { key: "company", label: "الشركة / الفرع", value: (o) => [nameOf(o.company), nameOf(o.branch)].filter(Boolean).join(" - ") },
  { key: "courier", label: "المندوب", value: (o) => nameOf(o.delivery?.courier) },
  { key: "price", label: "السعر", value: (o) => num(o.price), cell: (o) => money(o.price), numeric: true },
  { key: "cost", label: "التكلفة", value: (o) => num(o.supplier_cost), cell: (o) => money(o.supplier_cost), numeric: true },
  { key: "delivery_cost", label: "تكلفة التوصيل", value: (o) => num(o.delivery_cost), cell: (o) => money(o.delivery_cost), numeric: true },
  { key: "margin", label: "الهامش", value: (o) => num(o.margin), cell: (o) => money(o.margin), numeric: true },
  { key: "settle", label: "التسوية", value: (o) => o.settlement_status_text || o.settlement_status },
];

export default function Orders() {
  const { filters, setFilters, reset } = useUrlFilters();
  const { data, isLoading, isFetching, isError, error } = useApi("report", getReport, {
    ...filters,
    include_orders: "1",
    include_finance: "0",
  });

  const orders = data?.orders || [];
  const series = useMemo(() => daysToSeries(data?.days), [data]);
  const statuses = useMemo(() => {
    const fromDays = statusBreakdown(data?.days, data?.filterOptions?.order_statuses);
    return fromDays.length ? fromDays : countBy(orders, (o) => o.status_text);
  }, [data, orders]);
  const channels = useMemo(() => countBy(orders, (o) => o.channel_text || o.channel), [orders]);

  return (
    <>
      <PageHeader icon={ClipboardList} title="إحصائيات الطلبات" subtitle="كل الطلبات مع الحالات والقنوات والتفاصيل" fetching={isFetching} />
      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        options={data?.filterOptions}
        selects={ALL_SELECTS}
        extra={
          <label className="col-span-2 flex items-center gap-1.5 text-xs font-bold cursor-pointer pb-2">
            <input type="checkbox" checked={filters.failed_only === "1"} onChange={(e) => setFilters({ failed_only: e.target.checked ? "1" : "" })} />
            الطلبات الفاشلة فقط
          </label>
        }
      />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <SummaryStats s={data?.summary} compact />
          <Section title="عدد الطلبات يوميًا" icon={Activity}>
            <TrendChart data={series} y="orders_count" metricLabel="الطلبات" />
          </Section>
          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="حسب الحالة" icon={PieChart}>
              <ShareBars rows={statuses} />
            </Section>
            <Section title="حسب القناة" icon={Radio}>
              <ShareBars rows={channels} />
            </Section>
          </div>
          <Section title="قائمة الطلبات" icon={Table2}>
            <DataTable fileName="الطلبات" rows={orders} columns={COLUMNS} />
          </Section>
        </>
      )}
    </>
  );
}
