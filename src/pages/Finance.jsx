import { useMemo } from "react";
import { Activity, Coins, Layers, Receipt, Scale, Wallet } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { Empty, ErrorBox, Loading, PageHeader, Section, Stat, StatGrid } from "@/components/ui";
import { ShareBars, TrendChart } from "@/components/charts";
import { daysToSeries, pickSelects } from "@/components/reportParts";
import { fmtNum, money, num, pct } from "@/lib/format";

const SETTLEMENT_COLS = [
  { key: "code", label: "الكود", value: (s) => s.code_display || s.code },
  { key: "title", label: "العنوان", value: (s) => s.title },
  { key: "type", label: "النوع", value: (s) => s.settlement_type_text },
  { key: "party", label: "الطرف", value: (s) => s.counterparty_name },
  { key: "period", label: "الفترة", value: (s) => [s.period_from, s.period_to].filter(Boolean).join(" ← ") },
  { key: "total", label: "الإجمالي", value: (s) => num(s.total_amount ?? s.total_with_vat ?? s.amount), cell: (s) => money(s.total_amount ?? s.total_with_vat ?? s.amount), numeric: true },
  { key: "paid", label: "المدفوع", value: (s) => num(s.paid_amount), cell: (s) => money(s.paid_amount), numeric: true },
  { key: "remaining", label: "المتبقي", value: (s) => num(s.remaining_amount), cell: (s) => money(s.remaining_amount), numeric: true },
  { key: "status", label: "الحالة", value: (s) => s.lifecycle_text },
];

/** Columns for API lists whose shape is not fixed (penalties, withdrawals ...) */
const autoColumns = (rows) =>
  [...new Set((rows || []).flatMap((r) => Object.keys(r || {})))]
    .filter((k) => (rows || []).some((r) => r?.[k] !== null && r?.[k] !== undefined && typeof r[k] !== "object"))
    .slice(0, 10)
    .map((k) => ({ key: k, label: k, value: (r) => (typeof r[k] === "object" ? "" : r[k]) }));

export default function Finance() {
  const { filters, setFilters, reset } = useUrlFilters();
  const { data, isLoading, isFetching, isError, error } = useApi("report", getReport, {
    ...filters,
    include_orders: "0",
    include_finance: "1",
  });
  const f = data?.finance || {};
  const o = f.orders || data?.summary || {};
  const series = useMemo(() => daysToSeries(data?.days), [data]);
  const byType = (f.settlements_by_type || []).map((r) => ({ label: r.type_text || r.label || r.type, value: num(r.total) }));
  const netProfit = typeof f.net_profit === "object" ? f.net_profit?.value ?? f.net_profit?.total : f.net_profit;

  return (
    <>
      <PageHeader icon={Wallet} title="الإحصائيات المالية" subtitle="الإيرادات والتكاليف والهامش والتسويات والغرامات" fetching={isFetching} />
      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        options={data?.filterOptions}
        selects={pickSelects("kitchen_id", "company_id", "package_id", "org_id", "settlement_status", "channel")}
      />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <StatGrid>
            <Stat label="الإيرادات" value={money(o.revenue)} icon={Coins} sub={o.revenue_with_vat !== undefined ? `شاملة الضريبة ${money(o.revenue_with_vat)}` : ""} />
            <Stat label="تكلفة المطابخ" value={money(o.kitchens_cost ?? o.cost)} sub={o.kitchens_cost_with_vat !== undefined ? `شاملة الضريبة ${money(o.kitchens_cost_with_vat)}` : ""} />
            <Stat label="هامش الربح" value={money(o.gross_margin ?? o.margin)} tone="good" icon={Scale} sub={o.margin_pct !== undefined ? `نسبة ${pct(o.margin_pct)}` : ""} />
            {netProfit !== undefined && <Stat label="صافي الربح" value={money(netProfit)} tone={num(netProfit) < 0 ? "bad" : "good"} />}
            {(o.settled_kitchen_cost ?? o.settled_cost) !== undefined && <Stat label="تكلفة مُسوّاة" value={money(o.settled_kitchen_cost ?? o.settled_cost)} />}
            {(o.unsettled_kitchen_cost ?? o.unsettled_cost) !== undefined && (
              <Stat label="تكلفة غير مُسوّاة" value={money(o.unsettled_kitchen_cost ?? o.unsettled_cost)} tone="bad" />
            )}
            {f.penalties_summary && <Stat label="الغرامات" value={money(f.penalties_summary.total)} sub={`مطابخ ${money(f.penalties_summary.kitchen)} • توصيل ${money(f.penalties_summary.delivery)}`} />}
            {data?.summary?.avg_order_value !== undefined && <Stat label="متوسط قيمة الطلب" value={money(data.summary.avg_order_value)} />}
            {data?.summary?.orders_count !== undefined && <Stat label="عدد الطلبات" value={fmtNum(data.summary.orders_count)} />}
          </StatGrid>

          <Section title="الإيرادات اليومية" icon={Activity}>
            <TrendChart data={series} y="revenue" metricLabel="الإيرادات" format={money} />
          </Section>

          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="التسويات حسب النوع (الإجمالي)" icon={Layers}>
              <ShareBars rows={byType} format={money} />
            </Section>
            <Section title="الهامش اليومي" icon={Scale}>
              <TrendChart data={series} y="margin" metricLabel="الهامش" format={money} height={220} />
            </Section>
          </div>

          <Section title="التسويات" icon={Receipt}>
            {f.settlements?.length ? <DataTable fileName="التسويات" rows={f.settlements} columns={SETTLEMENT_COLS} /> : <Empty />}
          </Section>
          {f.delivery_settlements?.length > 0 && (
            <Section title="تسويات المناديب ومؤسسات التوصيل" icon={Receipt}>
              <DataTable fileName="تسويات_التوصيل" rows={f.delivery_settlements} columns={autoColumns(f.delivery_settlements)} />
            </Section>
          )}
          {f.penalties?.length > 0 && (
            <Section title="الغرامات" icon={Receipt}>
              <DataTable fileName="الغرامات" rows={f.penalties} columns={autoColumns(f.penalties)} />
            </Section>
          )}
          {f.withdrawals?.length > 0 && (
            <Section title="المسحوبات" icon={Receipt}>
              <DataTable fileName="المسحوبات" rows={f.withdrawals} columns={autoColumns(f.withdrawals)} />
            </Section>
          )}
        </>
      )}
    </>
  );
}
