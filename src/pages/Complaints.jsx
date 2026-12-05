import { useMemo } from "react";
import { Activity, AlertTriangle, ChefHat, Building2, CheckCircle2, Clock, MessageSquareWarning, PieChart, Table2 } from "lucide-react";
import { getComplaints } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section, Stat, StatGrid } from "@/components/ui";
import { RankChart, ShareBars, TrendChart } from "@/components/charts";
import { fmtNum, pct } from "@/lib/format";

const STATUSES = [
  { value: "new", label: "جديدة" },
  { value: "in_progress", label: "قيد التحقيق" },
  { value: "resolved", label: "تم الحل" },
  { value: "rejected", label: "مرفوضة" },
];
const TYPES = [
  { value: "meal_quality", label: "جودة الوجبة" },
  { value: "late_delivery", label: "تأخر التوصيل" },
  { value: "missing_items", label: "نقص في الطلب" },
  { value: "wrong_meal", label: "وجبة خاطئة" },
  { value: "cancellation", label: "طلب إلغاء" },
  { value: "other", label: "أخرى" },
];
const PRIORITIES = [
  { value: "high", label: "عالية" },
  { value: "medium", label: "متوسطة" },
  { value: "low", label: "منخفضة" },
];
const labelOf = (list, v) => list.find((x) => x.value === v)?.label || v || "غير محدد";

// Raw API row → the fields used here
const norm = (r) => ({
  code: r.complaint_code || r.code || r.complaint_id || r.id,
  date: String(r.created_at || r.createdAt || "").slice(0, 10),
  status: r.complaint_status || r.status,
  statusText: r.statusText || labelOf(STATUSES, r.complaint_status || r.status),
  type: r.complaint_type || r.type,
  typeText: r.complaintTypeText || labelOf(TYPES, r.complaint_type || r.type),
  priority: r.priority,
  priorityText: r.priorityText || labelOf(PRIORITIES, r.priority),
  customer: r.customer_name || r.employee_name || r.requester_name || r.full_name || r.user_name || "",
  company: r.company_name || r.companyName || "",
  kitchen: r.kitchen_name || r.kitchenName || "",
  meal: r.meal_name_ar || r.meal_name || r.mealName || "",
  order: r.order_code || r.orderNumber || r.order_id || "",
  subject: r.subject || r.description || r.details || "",
});

const countBy = (rows, key) => {
  const m = {};
  rows.forEach((r) => {
    const k = r[key] || "غير محدد";
    m[k] = (m[k] || 0) + 1;
  });
  return Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));
};

export default function Complaints() {
  const { filters, setFilters, reset } = useUrlFilters();
  // the complaints endpoint filters by status/type/priority/search; dates, kitchen and company are applied here
  const { data, isLoading, isFetching, isError, error } = useApi("complaints", getComplaints, {
    page: 1,
    limit: 1000,
    search: filters.search,
    complaint_status: filters.complaint_status,
    complaint_type: filters.complaint_type,
    priority: filters.priority,
  });

  const all = useMemo(() => (data?.rows || []).map(norm), [data]);
  const rows = useMemo(
    () =>
      all.filter(
        (r) =>
          (!filters.date_from || !r.date || r.date >= filters.date_from) &&
          (!filters.date_to || !r.date || r.date <= filters.date_to) &&
          (!filters.kitchen || r.kitchen === filters.kitchen) &&
          (!filters.company || r.company === filters.company),
      ),
    [all, filters],
  );
  const uniq = (k) => [...new Set(all.map((r) => r[k]).filter(Boolean))].map((v) => ({ value: v, label: v }));

  const perDay = useMemo(() => {
    const m = {};
    rows.forEach((r) => r.date && (m[r.date] = (m[r.date] || 0) + 1));
    return Object.keys(m)
      .sort()
      .map((d) => ({ label: d.slice(5), count: m[d] }));
  }, [rows]);

  const count = (s) => rows.filter((r) => r.status === s).length;
  const resolved = count("resolved");

  return (
    <>
      <PageHeader icon={MessageSquareWarning} title="إحصائيات الشكاوى" subtitle="أعداد الشكاوى وأنواعها وحالاتها حسب المطبخ والشركة" fetching={isFetching} />
      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        selects={[
          ["complaint_status", "الحالة", STATUSES],
          ["complaint_type", "النوع", TYPES],
          ["priority", "الأولوية", PRIORITIES],
          ["kitchen", "المطبخ", uniq("kitchen")],
          ["company", "الشركة", uniq("company")],
        ]}
      />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <StatGrid>
            <Stat label="إجمالي الشكاوى" value={fmtNum(rows.length)} icon={MessageSquareWarning} />
            <Stat label="جديدة" value={fmtNum(count("new"))} icon={AlertTriangle} tone="bad" />
            <Stat label="قيد التحقيق" value={fmtNum(count("in_progress"))} icon={Clock} />
            <Stat label="تم الحل" value={fmtNum(resolved)} icon={CheckCircle2} tone="good" />
            <Stat label="نسبة الحل" value={pct(rows.length ? (resolved / rows.length) * 100 : 0)} />
          </StatGrid>
          <Section title="الشكاوى يوميًا" icon={Activity}>
            <TrendChart data={perDay} y="count" metricLabel="الشكاوى" />
          </Section>
          <div className="grid lg:grid-cols-3 gap-5">
            <Section title="حسب الحالة" icon={PieChart}>
              <ShareBars rows={countBy(rows, "statusText")} />
            </Section>
            <Section title="حسب النوع" icon={PieChart}>
              <ShareBars rows={countBy(rows, "typeText")} />
            </Section>
            <Section title="حسب الأولوية" icon={PieChart}>
              <ShareBars rows={countBy(rows, "priorityText")} />
            </Section>
          </div>
          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="أكثر المطابخ شكاوى" icon={ChefHat}>
              <RankChart data={countBy(rows.filter((r) => r.kitchen), "kitchen")} value="value" metricLabel="الشكاوى" />
            </Section>
            <Section title="أكثر الشركات شكاوى" icon={Building2}>
              <RankChart data={countBy(rows.filter((r) => r.company), "company")} value="value" metricLabel="الشكاوى" />
            </Section>
          </div>
          <Section title="قائمة الشكاوى" icon={Table2}>
            <DataTable
              fileName="الشكاوى"
              rows={rows}
              columns={[
                { key: "code", label: "الكود", value: (r) => r.code },
                { key: "date", label: "التاريخ", value: (r) => r.date },
                { key: "customer", label: "مقدم الشكوى", value: (r) => r.customer },
                { key: "company", label: "الشركة", value: (r) => r.company },
                { key: "kitchen", label: "المطبخ", value: (r) => r.kitchen },
                { key: "meal", label: "الوجبة", value: (r) => r.meal },
                { key: "type", label: "النوع", value: (r) => r.typeText },
                { key: "priority", label: "الأولوية", value: (r) => r.priorityText },
                { key: "status", label: "الحالة", value: (r) => r.statusText },
              ]}
            />
          </Section>
        </>
      )}
    </>
  );
}
