import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Check, Receipt, Wallet } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import { Labeled, field } from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { TrendChart } from "@/components/charts";
import { Button, Card, Empty, ErrorBox, Loading, PageHeader, Section, Stat, StatGrid, Tabs } from "@/components/ui";
import { fmtNum, money, num, pct, toOptions } from "@/lib/format";
import { cn } from "@/lib/utils";

const NO_DATA = "لا توجد بيانات في هذه الفترة";
const PALETTE = ["#3c7935", "#2563eb", "#d97706", "#7c3aed", "#0891b2", "#db2777"];
const AXIS = { fontSize: 11, fill: "#64748b", fontFamily: "Cairo" };
const sum = (rows, k) => rows.reduce((s, r) => s + num(r[k]), 0);
const neg = (v) => (num(v) < 0 ? "text-red-600" : "");

/* ------------------------------------------------------------------ */
/* حسب نوع المنتج                                                      */
/* ------------------------------------------------------------------ */
const TYPE_COLS = [
  { key: "orders_count", label: "عدد الطلبات", fmt: fmtNum },
  { key: "canceled_count", label: "الملغي", fmt: fmtNum },
  { key: "revenue", label: "الإيراد", fmt: money },
  { key: "cost", label: "تكلفة المطابخ", fmt: money },
  { key: "delivery_cost", label: "تكلفة التوصيل", fmt: money },
  { key: "discounts", label: "الخصومات", fmt: money },
  { key: "net_margin", label: "صافي الهامش", fmt: money, signed: true },
  { key: "margin_pct", label: "نسبة الهامش", fmt: pct, noTotal: true },
  { key: "avg_order_value", label: "متوسط الطلب", fmt: money, noTotal: true },
  { key: "revenue_share_pct", label: "نسبة من الإيراد", fmt: pct, noTotal: true },
];

function ProductTypes({ rows }) {
  const [hideEmpty, setHideEmpty] = useState(false);
  const shown = hideEmpty ? rows.filter((r) => num(r.orders_count) > 0) : rows;
  const active = rows.filter((r) => num(r.orders_count) > 0); // الرسوم من غير الأنواع الفاضية

  const columns = [
    { key: "name", label: "النوع", value: (r) => r.name || r.product_type },
    ...TYPE_COLS.map((c) => ({
      key: c.key,
      label: c.label,
      value: (r) => num(r[c.key]),
      cell: (r) => <span className={c.signed ? neg(r[c.key]) : ""}>{c.fmt(r[c.key])}</span>,
      numeric: true,
    })),
  ];
  const total = Object.fromEntries(TYPE_COLS.filter((c) => !c.noTotal).map((c) => [c.key, sum(rows, c.key)]));
  const donut = active.map((r) => ({ name: r.name || r.product_type, value: num(r.revenue) }));
  const bars = active.map((r) => ({
    name: r.name || r.product_type,
    revenue: num(r.revenue),
    cost: num(r.cost),
    delivery_cost: num(r.delivery_cost),
    discounts: num(r.discounts),
  }));

  return (
    <div className="space-y-5">
      <Section
        title="حسب نوع المنتج"
        icon={Wallet}
        actions={
          <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
            <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} />
            إخفاء الأنواع الفاضية
          </label>
        }
      >
        <div className="space-y-3">
          <DataTable fileName="الإحصائيات_المالية" rows={shown} columns={columns} pageSize={50} searchable={false} />
          <div className="overflow-x-auto rounded-xl border border-primary/30 bg-primary/5">
            <table className="w-full text-xs">
              <tbody>
                <tr className="font-black">
                  <td className="p-2.5">الإجمالي</td>
                  {TYPE_COLS.filter((c) => !c.noTotal).map((c) => (
                    <td key={c.key} className="p-2.5 tabular-nums whitespace-nowrap">
                      <span className="block text-[10px] font-bold text-muted-foreground">{c.label}</span>
                      <span className={c.signed ? neg(total[c.key]) : ""}>{c.fmt(total[c.key])}</span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      {active.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Section title="توزيع الإيراد حسب النوع">
            <div dir="ltr" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donut} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2}>
                    {donut.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => money(v)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Section>
          <Section title="الإيراد مقابل التكاليف">
            <div dir="ltr" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bars}>
                  <CartesianGrid stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="name" tick={AXIS} />
                  <YAxis tick={AXIS} />
                  <Tooltip formatter={(v) => money(v)} />
                  <Legend />
                  <Bar dataKey="revenue" name="الإيراد" fill="#3c7935" stackId="rev" />
                  <Bar dataKey="cost" name="تكلفة المطابخ" fill="#d97706" stackId="cost" />
                  <Bar dataKey="delivery_cost" name="التوصيل" fill="#2563eb" stackId="cost" />
                  <Bar dataKey="discounts" name="الخصومات" fill="#dc2626" stackId="cost" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* تكلفة التوصيل                                                       */
/* ------------------------------------------------------------------ */
function DeliveryCosts({ d }) {
  if (!d || (!num(d.total) && !d.by_org?.length && !d.by_day?.length)) return <Empty text={NO_DATA} />;
  const orgCols = [
    { key: "name", label: "المؤسسة", value: (r) => r.name },
    { key: "work_days", label: "أيام العمل", value: (r) => num(r.work_days), numeric: true },
    { key: "orders_count", label: "الطلبات", value: (r) => num(r.orders_count), cell: (r) => fmtNum(r.orders_count), numeric: true },
    { key: "cost", label: "التكلفة", value: (r) => num(r.cost), cell: (r) => money(r.cost), numeric: true },
    { key: "settled", label: "مسوّى", value: (r) => num(r.settled), cell: (r) => money(r.settled), numeric: true },
    { key: "unsettled", label: "غير مسوّى", value: (r) => num(r.unsettled), cell: (r) => money(r.unsettled), numeric: true },
  ];
  const byDay = (d.by_day || []).map((r) => ({ ...r, label: String(r.date).slice(5), cost: num(r.cost) }));
  return (
    <div className="space-y-5">
      <StatGrid>
        <Stat label="إجمالي تكلفة التوصيل" value={money(d.total)} />
        <Stat label="التكلفة لكل طلب متوصّل" value={money(d.cost_per_delivered_order)} />
        <Stat label="أيام العمل" value={fmtNum(d.work_days)} />
        <Stat label="الطلبات" value={fmtNum(d.orders_count)} />
      </StatGrid>
      {d.source_text && <p className="text-[11px] text-muted-foreground">المصدر: {d.source_text}</p>}
      {d.by_org?.length > 0 && (
        <Section title="حسب المؤسسة">
          <DataTable fileName="تكلفة_التوصيل_حسب_المؤسسة" rows={d.by_org} columns={orgCols} searchable={false} />
        </Section>
      )}
      {byDay.length > 0 && (
        <Section title="تكلفة التوصيل اليومية">
          <TrendChart data={byDay} y="cost" metricLabel="التكلفة" format={money} />
        </Section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* المكافآت والخصومات                                                  */
/* ------------------------------------------------------------------ */
const ITEM_COLS = [
  { key: "counterparty_name", label: "الجهة", value: (r) => r.counterparty_name },
  { key: "settlement_code", label: "التسوية", value: (r) => r.settlement_code },
  { key: "settlement_type_text", label: "نوع التسوية", value: (r) => r.settlement_type_text },
  { key: "reason", label: "السبب", value: (r) => r.reason },
  { key: "amount", label: "المبلغ", value: (r) => num(r.amount), cell: (r) => money(r.amount), numeric: true },
  { key: "created_at", label: "التاريخ", value: (r) => r.created_at },
];

function Rewards({ r }) {
  if (!r || (!num(r.total) && !r.items?.length)) return <Empty text={NO_DATA} />;
  return (
    <div className="space-y-5">
      <StatGrid>
        <Stat label="إجمالي المكافآت" value={money(r.total)} tone="good" />
        {(r.by_type || []).map((t) => (
          <Stat key={t.type} label={t.type_text || t.type} value={money(t.total)} sub={`${fmtNum(t.count)} بند`} />
        ))}
      </StatGrid>
      {r.items?.length > 0 && (
        <Section title="بنود المكافآت" icon={Receipt}>
          <DataTable fileName="المكافآت" rows={r.items} columns={ITEM_COLS} />
        </Section>
      )}
    </div>
  );
}

function Discounts({ d }) {
  if (!d || !num(d.total)) return <Empty text={NO_DATA} />;
  const parts = ["customer_discounts", "settlement_deductions", "compensation_credits"].filter((k) => d[k]);
  const couponCols = [
    { key: "invoice_number", label: "الفاتورة", value: (r) => r.invoice_number },
    { key: "subscription_code", label: "الاشتراك", value: (r) => r.subscription_code },
    { key: "customer_name", label: "العميل", value: (r) => r.customer_name },
    { key: "start_date", label: "البداية", value: (r) => r.start_date },
    { key: "subtotal", label: "قبل الخصم", value: (r) => num(r.subtotal), cell: (r) => money(r.subtotal), numeric: true },
    { key: "discount", label: "الخصم", value: (r) => num(r.discount), cell: (r) => money(r.discount), numeric: true },
    { key: "coupon_code", label: "الكوبون", value: (r) => r.coupon_code },
    { key: "total", label: "الإجمالي", value: (r) => num(r.total), cell: (r) => money(r.total), numeric: true },
    { key: "invoice_status", label: "حالة الفاتورة", value: (r) => r.invoice_status },
  ];
  return (
    <div className="space-y-5">
      <StatGrid>
        <Stat label="إجمالي الخصومات" value={money(d.total)} tone="bad" />
        {parts.map((k) => (
          <Stat key={k} label={d[k].text || k} value={money(d[k].total)} sub={`${fmtNum(d[k].count)} بند`} />
        ))}
      </StatGrid>
      {d.customer_discounts?.items?.length > 0 && (
        <Section title="خصومات وكوبونات الاشتراكات" icon={Receipt}>
          <DataTable fileName="كوبونات_الاشتراكات" rows={d.customer_discounts.items} columns={couponCols} />
        </Section>
      )}
      {d.settlement_deductions?.items?.length > 0 && (
        <Section title="خصومات على التسويات" icon={Receipt}>
          <DataTable fileName="خصومات_التسويات" rows={d.settlement_deductions.items} columns={ITEM_COLS} />
        </Section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* صافي الربح — Waterfall                                              */
/* ------------------------------------------------------------------ */
const STEPS = [
  ["revenue", "الإيراد", 1],
  ["kitchens_cost", "تكلفة المطابخ", -1],
  ["delivery_cost", "تكلفة التوصيل", -1],
  ["customer_discounts", "خصومات العملاء", -1],
  ["compensation_credits", "تعويضات المحفظة", -1],
  ["rewards", "المكافآت", -1],
  ["settlement_deductions", "خصومات التسويات", 1],
  ["penalties", "الغرامات", 1],
];

function NetProfit({ b, net }) {
  if (!b) return <Empty text={NO_DATA} />;
  const steps = STEPS.filter(([k]) => b[k] !== undefined && b[k] !== null);
  let run = 0;
  const data = steps.map(([k, label, sign]) => {
    const v = num(b[k]);
    const next = run + sign * v;
    const row = { label, lo: Math.min(run, next), span: Math.abs(next - run), color: sign > 0 ? "#3c7935" : "#dc2626", amount: sign * v };
    run = next;
    return row;
  });
  data.push({ label: "صافي الربح", lo: Math.min(0, num(net)), span: Math.abs(num(net)), color: num(net) < 0 ? "#dc2626" : "#1f5a1a", amount: num(net) });

  return (
    <div className="space-y-4">
      <div dir="ltr" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="#e5e7eb" vertical={false} />
            <XAxis dataKey="label" tick={AXIS} interval={0} />
            <YAxis tick={AXIS} />
            <Tooltip formatter={(_, __, p) => money(p.payload.amount)} labelFormatter={(l) => l} />
            <Bar dataKey="lo" stackId="w" fill="transparent" />
            <Bar dataKey="span" stackId="w">
              {data.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-xs">
          <tbody>
            {steps.map(([k, label, sign]) => (
              <tr key={k} className="border-t first:border-t-0 border-border/40">
                <td className="p-2.5 font-semibold">
                  {sign < 0 ? "−" : k === "revenue" ? "" : "+"} {label}
                </td>
                <td className="p-2.5 tabular-nums text-end">{money(b[k])}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-border bg-primary/5 font-black">
              <td className="p-2.5">= صافي الربح</td>
              <td className={cn("p-2.5 tabular-nums text-end", neg(net))}>{money(net)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* التسويات والغرامات                                                  */
/* ------------------------------------------------------------------ */
const SETTLEMENT_COLS = [
  { key: "code", label: "الكود", value: (s) => s.code_display || s.code },
  { key: "title", label: "العنوان", value: (s) => s.title },
  { key: "type", label: "النوع", value: (s) => s.settlement_type_text },
  { key: "party", label: "الطرف", value: (s) => s.counterparty_name },
  { key: "period", label: "الفترة", value: (s) => [s.period_from, s.period_to].filter(Boolean).join(" ← ") },
  { key: "total", label: "الإجمالي", value: (s) => num(s.total_amount ?? s.total_with_vat ?? s.amount), cell: (s) => fmtNum(s.total_amount ?? s.total_with_vat ?? s.amount), numeric: true },
  { key: "paid", label: "المدفوع", value: (s) => num(s.paid_amount), cell: (s) => fmtNum(s.paid_amount), numeric: true },
  { key: "remaining", label: "المتبقي", value: (s) => num(s.remaining_amount), cell: (s) => fmtNum(s.remaining_amount), numeric: true },
  { key: "status", label: "الحالة", value: (s) => s.lifecycle_text },
];

/** Columns for API lists whose shape is not fixed (penalties, withdrawals ...) */
const autoColumns = (rows) =>
  [...new Set((rows || []).flatMap((r) => Object.keys(r || {})))]
    .filter((k) => (rows || []).some((r) => r?.[k] !== null && r?.[k] !== undefined && typeof r[k] !== "object"))
    .slice(0, 10)
    .map((k) => ({ key: k, label: k, value: (r) => (typeof r[k] === "object" ? "" : r[k]) }));

function Settlements({ f }) {
  const blocks = [
    ["التسويات", "التسويات", f.settlements, SETTLEMENT_COLS],
    ["تسويات المناديب ومؤسسات التوصيل", "تسويات_التوصيل", f.delivery_settlements],
    ["الغرامات", "الغرامات", f.penalties],
    ["المسحوبات", "المسحوبات", f.withdrawals],
  ].filter(([, , rows]) => rows?.length);
  if (!blocks.length) return <Empty text={NO_DATA} />;
  return (
    <>
      {blocks.map(([title, file, rows, cols]) => (
        <Section key={file} title={title} icon={Receipt}>
          <DataTable fileName={file} rows={rows} columns={cols || autoColumns(rows)} />
        </Section>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* الصفحة                                                              */
/* ------------------------------------------------------------------ */
export default function Finance() {
  const { filters, setFilters } = useUrlFilters();
  const [tab, setTab] = useState("types");
  // التاريخ بيتطبق بزرار "تطبيق التغييرات"
  const [draft, setDraft] = useState({});
  const from = draft.date_from ?? filters.date_from ?? "";
  const to = draft.date_to ?? filters.date_to ?? "";
  const changes = ["date_from", "date_to"].filter((k) => draft[k] !== undefined && draft[k] !== filters[k]).length;

  const { data, isLoading, isFetching, isError, error } = useApi("finance-table", getReport, {
    date_from: filters.date_from,
    date_to: filters.date_to,
    product_type: filters.product_type,
    include_orders: "0",
    include_finance: "1",
  });
  const f = data?.finance || {};
  const s = data?.summary || {};
  const rows = useMemo(() => data?.productTypes || [], [data]);
  const typeOptions = toOptions(data?.filterOptions?.product_types);
  const netProfit = typeof f.net_profit === "object" ? f.net_profit?.value ?? f.net_profit?.total : f.net_profit;

  return (
    <>
      <PageHeader icon={Wallet} title="الإحصائيات المالية" subtitle="الإيرادات والتكاليف والهامش حسب نوع المنتج" fetching={isFetching} />

      <Card className="p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Labeled label="من">
            <input type="date" className={field} value={from} onChange={(e) => setDraft((d) => ({ ...d, date_from: e.target.value }))} />
          </Labeled>
          <Labeled label="إلى">
            <input type="date" className={field} value={to} onChange={(e) => setDraft((d) => ({ ...d, date_to: e.target.value }))} />
          </Labeled>
          {typeOptions.length > 0 && (
            <Labeled label="نوع المنتج">
              <select className={cn(field, "w-full sm:w-44")} value={filters.product_type || ""} onChange={(e) => setFilters({ product_type: e.target.value })}>
                <option value="">الكل</option>
                {typeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Labeled>
          )}
          <Button
            disabled={!changes}
            onClick={() => {
              setFilters({ date_from: from, date_to: to });
              setDraft({});
            }}
            className="relative"
          >
            <Check className="size-4" /> تطبيق التغييرات
            {changes > 0 && (
              <span className="absolute -top-1.5 -end-1.5 size-4 rounded-full bg-red-500 text-white text-[10px] grid place-items-center">{changes}</span>
            )}
          </Button>
        </div>
      </Card>

      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          <StatGrid>
            <Stat label="الإيراد" value={money(s.revenue)} />
            <Stat label="تكلفة المطابخ" value={money(s.cost)} />
            <Stat label="تكلفة التوصيل" value={money(s.delivery_cost ?? f.delivery_costs?.total)} />
            {f.rewards?.total !== undefined && <Stat label="المكافآت" value={money(f.rewards.total)} />}
            {f.discounts?.total !== undefined && <Stat label="الخصومات" value={money(f.discounts.total)} />}
            <Stat label="صافي الهامش" value={money(s.net_margin)} tone={num(s.net_margin) < 0 ? "bad" : "good"} />
            {netProfit !== undefined && <Stat label="صافي الربح" value={money(netProfit)} tone={num(netProfit) < 0 ? "bad" : "good"} />}
          </StatGrid>

          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              ["types", "حسب نوع المنتج"],
              ["delivery", "تكلفة التوصيل"],
              ["rewards", "المكافآت"],
              ["discounts", "الخصومات"],
              ["profit", "صافي الربح"],
              ["settlements", "التسويات والغرامات"],
            ]}
          />

          {tab === "types" ? (
            rows.length ? <ProductTypes rows={rows} /> : <Empty text={NO_DATA} />
          ) : tab === "delivery" ? (
            <DeliveryCosts d={f.delivery_costs} />
          ) : tab === "rewards" ? (
            <Rewards r={f.rewards} />
          ) : tab === "discounts" ? (
            <Discounts d={f.discounts} />
          ) : tab === "profit" ? (
            <Section title="من الإيراد إلى صافي الربح" icon={Wallet}>
              <NetProfit b={f.net_profit_breakdown} net={netProfit} />
            </Section>
          ) : (
            <Settlements f={f} />
          )}
        </>
      )}
    </>
  );
}
