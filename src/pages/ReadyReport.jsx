import { useMemo } from "react";
import { ChefHat, ClipboardList, Coins, FileBarChart, PackageCheck, PackageX, Table2, Utensils, Wallet } from "lucide-react";
import { getReportPage } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section, Stat, StatGrid } from "@/components/ui";
import { RankChart } from "@/components/charts";
import { fmtNum, money, num } from "@/lib/format";

const when = (r) => [r.delivery_date, String(r.delivery_time || "").slice(0, 5)].filter(Boolean).join(" ");
const C = {
  code: { key: "code", label: "رقم الطلب", value: (r) => r.code },
  recipient: { key: "recipient", label: "العميل / الموظف", value: (r) => r.recipient_name },
  company: { key: "company", label: "الشركة", value: (r) => r.company_name },
  kitchen: { key: "kitchen", label: "المطبخ", value: (r) => r.kitchen_name },
  meal: { key: "meal", label: "الوجبة", value: (r) => r.meal_name },
  date: { key: "date", label: "تاريخ التسليم", value: when },
  status: { key: "status", label: "الحالة", value: (r) => r.status_text },
};
const ORDER = [C.code, C.recipient, C.company, C.kitchen, C.meal, C.date];

/** The five ready reports of report_pages.php */
const REPORTS = {
  "kitchen-meals": {
    api: "kitchen_meals",
    title: "تقرير وجبات المطابخ",
    icon: ChefHat,
    status: true,
    columns: [
      C.kitchen,
      C.meal,
      { key: "qty", label: "الكمية", value: (r) => num(r.quantity), numeric: true },
      { key: "cost", label: "تكلفة المورد", value: (r) => num(r.supplier_cost), cell: (r) => money(r.supplier_cost), numeric: true },
      { key: "sale", label: "قيمة البيع", value: (r) => num(r.sale_value), cell: (r) => money(r.sale_value), numeric: true },
    ],
    cards: [
      ["total_quantity", "إجمالي الكميات", fmtNum, Utensils],
      ["total_value", "إجمالي القيمة", money, Coins],
    ],
    chart: { by: "kitchen_name", value: (r) => num(r.quantity), label: "الكمية حسب المطبخ" },
  },
  orders: {
    api: "orders",
    title: "تقرير الطلبات",
    icon: FileBarChart,
    status: true,
    columns: [...ORDER, C.status],
    cards: [["orders_count", "عدد الطلبات", fmtNum, ClipboardList]],
    chart: { by: "kitchen_name", value: () => 1, label: "الطلبات حسب المطبخ" },
  },
  collection: {
    api: "collection",
    title: "تقرير التحصيل والتسوية",
    icon: Wallet,
    status: true,
    columns: [
      ...ORDER,
      { key: "amount", label: "المبلغ", value: (r) => num(r.amount), cell: (r) => money(r.amount), numeric: true },
      { key: "settle", label: "حالة التسوية", value: (r) => r.settlement_status_text },
    ],
    cards: [
      ["total_amount", "إجمالي المبالغ", money, Coins],
      ["settled_amount", "تمت تسويتها", money, Wallet],
      ["unsettled_amount", "بانتظار التسوية", money, Wallet],
    ],
    chart: { by: "company_name", value: (r) => num(r.amount), label: "المبالغ حسب الشركة", fmt: money },
  },
  unavailable: {
    api: "unavailable",
    title: "طلبات الوجبات غير المتاحة",
    icon: PackageX,
    status: false,
    columns: [C.recipient, C.company, C.kitchen, C.meal, C.date, C.status, { key: "reason", label: "السبب", value: (r) => r.reason }],
    cards: [["orders_count", "عدد الطلبات", fmtNum, ClipboardList]],
    chart: { by: "meal_name", value: () => 1, label: "أكثر الوجبات غير المتاحة" },
  },
  pickup: {
    api: "receipt",
    title: "تقرير استلام الطلبات",
    icon: PackageCheck,
    status: false,
    columns: [...ORDER, C.status],
    cards: [["orders_count", "عدد الطلبات", fmtNum, ClipboardList]],
    chart: { by: "kitchen_name", value: () => 1, label: "الاستلام حسب المطبخ" },
  },
};

export default function ReadyReport({ id }) {
  const meta = REPORTS[id];
  const { filters, setFilters, reset } = useUrlFilters();
  const { data, isLoading, isFetching, isError, error } = useApi("reportPage", getReportPage, {
    report: meta.api,
    company_id: filters.company_id,
    kitchen_id: filters.kitchen_id,
    order_status: meta.status ? filters.order_status : "",
    date_from: filters.date_from,
    date_to: filters.date_to,
    search: filters.search,
    page: 1,
    limit: 2000,
  });
  const rows = data?.rows || [];
  const cards = data?.cards || {};
  const fo = data?.filterOptions || {};

  const chart = useMemo(() => {
    const m = {};
    rows.forEach((r) => {
      const k = r[meta.chart.by] || "غير محدد";
      m[k] = (m[k] || 0) + meta.chart.value(r);
    });
    return Object.entries(m).map(([label, value]) => ({ label, value }));
  }, [rows, meta]);

  return (
    <>
      <PageHeader icon={meta.icon} title={meta.title} subtitle="تقرير جاهز — حسب الفترة والشركة والمطبخ" fetching={isFetching} />
      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        options={{ companies: fo.companies, kitchens: fo.kitchens, statuses: fo.order_statuses }}
        selects={[
          ["company_id", "الشركة", "companies"],
          ["kitchen_id", "المطبخ", "kitchens"],
          ...(meta.status ? [["order_status", "حالة الطلب", "statuses"]] : []),
        ]}
      />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <StatGrid>
            {meta.cards.map(([k, label, fmt, Icon]) => (
              <Stat key={k} label={label} value={fmt(cards[k] ?? (k === "orders_count" ? data?.total : 0))} icon={Icon} />
            ))}
          </StatGrid>
          <Section title={meta.chart.label} icon={meta.icon}>
            <RankChart data={chart} value="value" metricLabel={meta.chart.label} format={meta.chart.fmt} />
          </Section>
          <Section title="البيانات" icon={Table2}>
            <DataTable fileName={meta.title} rows={rows} columns={meta.columns} />
          </Section>
        </>
      )}
    </>
  );
}
