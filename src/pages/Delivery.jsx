import { useMemo, useState } from "react";
import { BarChart3, Bike, Building2, MapPinned, Table2, Users } from "lucide-react";
import { getCouriersReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import FiltersBar from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { ErrorBox, Loading, PageHeader, Section, Stat, StatGrid, Tabs } from "@/components/ui";
import { RankChart } from "@/components/charts";
import { dash, fmtNum, money, nameOf, num, pct } from "@/lib/format";

const SELECTS = [
  ["courier_id", "المندوب", "couriers"],
  ["org_id", "المؤسسة", "orgs"],
  ["team_id", "الفريق", "teams"],
  ["zone_id", "المنطقة", "zones"],
  ["district_id", "الحي", "districts"],
  ["kitchen_id", "المطبخ", "kitchens"],
  ["company_id", "الشركة", "companies"],
  ["status", "حالة الطلب", "statuses"],
  ["courier_status", "حالة المندوب", "courier_statuses"],
  ["vehicle", "المركبة", "vehicles"],
];

const RANK = {
  delivered_count: "تم التسليم",
  orders_count: "الطلبات",
  delivery_rate: "نسبة التسليم",
  complaints_count: "الشكاوى",
};

const GROUP_COLS = [
  { key: "name", label: "الاسم", value: (r) => r.label },
  { key: "couriers", label: "المناديب", value: (r) => r.couriers_count, numeric: true },
  { key: "orders", label: "الطلبات", value: (r) => r.orders_count, cell: (r) => fmtNum(r.orders_count), numeric: true },
  { key: "delivered", label: "تم التسليم", value: (r) => r.delivered_count, cell: (r) => fmtNum(r.delivered_count), numeric: true },
  { key: "days", label: "أيام العمل", value: (r) => r.work_days, numeric: true },
  { key: "due", label: "المستحق", value: (r) => num(r.due_amount), cell: (r) => money(r.due_amount), numeric: true },
  { key: "unsettled", label: "المتبقي", value: (r) => num(r.unsettled_amount), cell: (r) => money(r.unsettled_amount), numeric: true },
];

const groupRows = (list) =>
  (list || []).map((r) => ({
    ...r,
    label: nameOf(r) || r.code || "—",
    orders_count: num(r.orders_count),
    delivered_count: num(r.delivered_count),
  }));

export default function Delivery() {
  const { filters, setFilters, reset } = useUrlFilters();
  const { data, isLoading, isFetching, isError, error } = useApi("couriers", getCouriersReport, { ...filters, include_orders: "0" });
  const [rank, setRank] = useState("delivered_count");
  const [tab, setTab] = useState("couriers");

  const s = data?.summary || {};
  const couriers = useMemo(
    () =>
      (data?.rows || []).map((r) => ({
        ...r,
        label: nameOf(r.courier) || "—",
        orders_count: num(r.summary?.orders_count),
        delivered_count: num(r.summary?.delivered_count),
        delivery_rate: num(r.summary?.delivery_rate),
        complaints_count: num(r.summary?.complaints_count),
      })),
    [data],
  );
  const orgs = useMemo(() => groupRows(data?.byOrg), [data]);
  const teams = useMemo(() => groupRows(data?.byTeam), [data]);
  const zones = useMemo(() => groupRows(data?.zones), [data]);
  const cs = s.courier_status_counts || {};

  return (
    <>
      <PageHeader icon={Bike} title="إحصائيات التوصيل والمناديب" subtitle="أداء المناديب ومؤسسات التوصيل والفرق والمناطق" fetching={isFetching} />
      <FiltersBar filters={filters} setFilters={setFilters} reset={reset} options={data?.filterOptions} selects={SELECTS} />
      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <StatGrid>
            {s.couriers_count !== undefined && <Stat label="المناديب" value={fmtNum(s.couriers_count)} sub={`نشط ${dash(s.active_count)} • موقوف ${dash(s.suspended_count)}`} icon={Bike} />}
            {Object.keys(cs).length > 0 && (
              <Stat label="متاح الآن" value={fmtNum(cs.available)} sub={`في مهمة ${fmtNum(cs.on_mission)} • خارج الخدمة ${fmtNum(cs.off_duty)}`} />
            )}
            {s.orders_count !== undefined && <Stat label="الطلبات" value={fmtNum(s.orders_count)} sub={`تم التسليم ${fmtNum(s.delivered_count)}`} />}
            {s.delivery_rate !== undefined && <Stat label="نسبة التسليم" value={pct(s.delivery_rate)} tone="good" />}
            {s.work_days !== undefined && <Stat label="أيام العمل" value={fmtNum(s.work_days)} sub={`مُسوّاة ${dash(s.settled_days)} • غير مُسوّاة ${dash(s.unsettled_days)}`} />}
            {s.due_amount !== undefined && <Stat label="المستحقات" value={money(s.due_amount)} sub={`المسدد ${money(s.settled_amount)}`} />}
            {s.unsettled_amount !== undefined && <Stat label="المتبقي للمناديب" value={money(s.unsettled_amount)} tone="bad" />}
            {s.complaints_count !== undefined && <Stat label="الشكاوى" value={fmtNum(s.complaints_count)} sub={`غرامات ${money(s.penalties_total)}`} />}
            {s.top_courier && <Stat label="أعلى مندوب" value={nameOf(s.top_courier)} sub={s.top_courier.delivered_count !== undefined ? `${s.top_courier.delivered_count} تسليم` : ""} />}
            {s.top_zone && <Stat label="أعلى منطقة" value={nameOf(s.top_zone)} sub={s.top_zone.orders_count !== undefined ? `${s.top_zone.orders_count} طلب` : ""} />}
          </StatGrid>

          <Section
            title="ترتيب المناديب"
            icon={BarChart3}
            actions={<Tabs value={rank} onChange={setRank} tabs={Object.entries(RANK)} />}
          >
            <RankChart data={couriers} value={rank} metricLabel={RANK[rank]} format={rank === "delivery_rate" ? pct : fmtNum} />
          </Section>

          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="الطلبات حسب المؤسسة" icon={Building2}>
              <RankChart data={orgs} value="orders_count" metricLabel="الطلبات" />
            </Section>
            <Section title="الطلبات حسب المنطقة" icon={MapPinned}>
              <RankChart data={zones} value="orders_count" metricLabel="الطلبات" />
            </Section>
          </div>

          <Section
            title="الجداول"
            icon={Table2}
            actions={
              <Tabs
                value={tab}
                onChange={setTab}
                tabs={[
                  ["couriers", "المناديب", Bike],
                  ["org", "المؤسسات", Building2],
                  ["team", "الفرق", Users],
                  ["zones", "المناطق", MapPinned],
                ]}
              />
            }
          >
            {tab === "couriers" && (
              <DataTable
                fileName="المناديب"
                rows={couriers}
                columns={[
                  { key: "name", label: "المندوب", value: (r) => r.label },
                  { key: "phone", label: "الهاتف", value: (r) => r.courier?.phone },
                  { key: "org", label: "المؤسسة", value: (r) => nameOf(r.org) },
                  { key: "team", label: "الفريق", value: (r) => nameOf(r.team) },
                  { key: "zone", label: "المنطقة", value: (r) => nameOf(r.zone) },
                  { key: "vehicle", label: "المركبة", value: (r) => r.courier?.vehicle_text },
                  { key: "cstatus", label: "حالة المندوب", value: (r) => r.courier?.courier_status_text },
                  { key: "orders", label: "الطلبات", value: (r) => r.orders_count, numeric: true },
                  { key: "delivered", label: "تم التسليم", value: (r) => r.delivered_count, numeric: true },
                  { key: "rate", label: "نسبة التسليم", value: (r) => r.delivery_rate, cell: (r) => pct(r.delivery_rate), numeric: true },
                  { key: "days", label: "أيام العمل", value: (r) => r.summary?.work_days, numeric: true },
                  { key: "unsettled", label: "المتبقي", value: (r) => num(r.finance?.period?.unsettled_amount), cell: (r) => money(r.finance?.period?.unsettled_amount), numeric: true },
                  { key: "complaints", label: "الشكاوى", value: (r) => r.complaints_count, numeric: true },
                ]}
              />
            )}
            {tab === "org" && <DataTable key="org" fileName="المؤسسات" rows={orgs} columns={GROUP_COLS} />}
            {tab === "team" && <DataTable key="team" fileName="الفرق" rows={teams} columns={GROUP_COLS} />}
            {tab === "zones" && (
              <DataTable
                key="zones"
                fileName="المناطق"
                rows={zones}
                columns={[
                  { key: "name", label: "المنطقة", value: (r) => r.label },
                  { key: "code", label: "الكود", value: (r) => r.code },
                  { key: "city", label: "المدينة", value: (r) => r.city },
                  { key: "couriers", label: "المناديب", value: (r) => r.couriers_count, numeric: true },
                  { key: "orders", label: "الطلبات", value: (r) => r.orders_count, numeric: true },
                  { key: "delivered", label: "تم التسليم", value: (r) => r.delivered_count, numeric: true },
                ]}
              />
            )}
          </Section>
        </>
      )}
    </>
  );
}
