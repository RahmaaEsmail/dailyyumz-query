import { useMemo, useState } from "react";
import { Check, Receipt, Wallet } from "lucide-react";
import { getReport } from "@/api/api";
import { useApi, useUrlFilters } from "@/hooks/useFilters";
import { Labeled, field } from "@/components/FiltersBar";
import DataTable from "@/components/DataTable";
import { Button, Card, Empty, ErrorBox, Loading, PageHeader, Section, Tabs } from "@/components/ui";
import { groupsToRows } from "@/components/reportParts";
import { dash, fmtNum, num } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ---------- الأعمدة (نفس ترتيب الكويري الأصلية) ---------- */
const METRIC_COLS = [
  { key: "order_count", label: "عدد الطلبات", aliases: ["order_count", "orders_count"] },
  { key: "total_orders_revenue", label: "إجمالي إيراد الطلبات", aliases: ["total_orders_revenue", "revenue"] },
  { key: "total_orders_cost", label: "إجمالي تكلفة الطلبات", aliases: ["total_orders_cost", "cost"] },
  { key: "total_delivery_cost", label: "إجمالي تكلفة التوصيل", aliases: ["total_delivery_cost", "delivery_cost"] },
  { key: "total_bonus", label: "إجمالي المكافآت", aliases: ["total_bonus", "bonus"] },
  { key: "total_deduction", label: "إجمالي الخصومات", aliases: ["total_deduction", "deduction"] },
];

const CHANNEL_LABEL = { b2b: "شركات (b2b)", b2c: "أفراد (b2c)" };
const channelText = (v) => CHANNEL_LABEL[String(v ?? "").toLowerCase()] || dash(v);

const pick = (r, aliases) => {
  for (const a of aliases) if (r?.[a] !== undefined && r?.[a] !== null) return num(r[a]);
  return null; // الـ API مش باعت العمود ده
};

/** يدوّر في رد الـ API على أي مصفوفة صفوفها فيها product_type */
function findProductRows(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 4) return null;
  if (Array.isArray(node)) {
    if (node.length && node[0] && typeof node[0] === "object" && "product_type" in node[0]) return node;
    return null;
  }
  for (const v of Object.values(node)) {
    const hit = findProductRows(v, depth + 1);
    if (hit) return hit;
  }
  return null;
}

function buildRows(data) {
  const raw = findProductRows(data?.finance) || findProductRows(data?.summary);
  if (raw) {
    return {
      exact: true,
      rows: raw.map((r) => ({
        product_type: r.product_type,
        b2b_b2c: r.b2b_b2c ?? r.channel ?? "",
        ...Object.fromEntries(METRIC_COLS.map((c) => [c.key, pick(r, c.aliases)])),
      })),
    };
  }
  // بديل: تجميع حسب القناة من التقرير العام (أعمدة التوصيل/الشيفت/المكافآت مش متاحة فيه)
  const rows = groupsToRows(data?.groups).map((g) => ({
    product_type: "الكل",
    b2b_b2c: g.key ?? g.label,
    order_count: g.orders_count,
    total_orders_revenue: g.revenue,
    total_orders_cost: g.cost,
    total_delivery_cost: null,
    total_bonus: null,
    total_deduction: null,
  }));
  return { exact: false, rows };
}

const cellNum = (v) => (v === null ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const sumOf = (rows, key) => (rows.some((r) => r[key] !== null) ? rows.reduce((s, r) => s + (r[key] ?? 0), 0) : null);

/* ---------- الجدول ---------- */
function MainTable({ rows }) {
  const columns = [
    { key: "product_type", label: "نوع المنتج", value: (r) => r.product_type },
    { key: "b2b_b2c", label: "القناة", value: (r) => r.b2b_b2c, cell: (r) => channelText(r.b2b_b2c) },
    ...METRIC_COLS.map((c) => ({
      key: c.key,
      label: c.label,
      value: (r) => r[c.key] ?? "",
      cell: (r) => (c.key === "order_count" ? (r[c.key] === null ? "—" : fmtNum(r[c.key])) : cellNum(r[c.key])),
      numeric: true,
    })),
  ];
  const totals = Object.fromEntries(METRIC_COLS.map((c) => [c.key, sumOf(rows, c.key)]));
  return (
    <div className="space-y-3">
      <DataTable fileName="الإحصائيات_المالية" rows={rows} columns={columns} pageSize={50} searchable={false} />
      <div className="overflow-x-auto rounded-xl border border-primary/30 bg-primary/5">
        <table className="w-full text-xs">
          <tbody>
            <tr className="font-black">
              <td className="p-2.5">الإجمالي</td>
              {METRIC_COLS.map((c) => (
                <td key={c.key} className="p-2.5 tabular-nums whitespace-nowrap">
                  <span className="block text-[10px] font-bold text-muted-foreground">{c.label}</span>
                  {c.key === "order_count" ? (totals[c.key] === null ? "—" : fmtNum(totals[c.key])) : cellNum(totals[c.key])}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- الجدول المحوري: نوع المنتج × القناة ---------- */
function PivotTable({ rows }) {
  const [metric, setMetric] = useState("total_orders_revenue");
  const channels = [...new Set(rows.map((r) => r.b2b_b2c))];
  const products = [...new Set(rows.map((r) => r.product_type))];
  const isCount = metric === "order_count";
  const fmt = (v) => (v === null ? "—" : isCount ? fmtNum(v) : cellNum(v));
  const cell = (p, c) => {
    const hit = rows.filter((r) => r.product_type === p && r.b2b_b2c === c);
    return hit.length ? sumOf(hit, metric) : null;
  };
  const rowTotal = (p) => sumOf(rows.filter((r) => r.product_type === p), metric);
  const colTotal = (c) => sumOf(rows.filter((r) => r.b2b_b2c === c), metric);

  return (
    <div className="space-y-3">
      <Labeled label="المقياس" className="max-w-64">
        <select className={cn(field, "w-full")} value={metric} onChange={(e) => setMetric(e.target.value)}>
          {METRIC_COLS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </Labeled>
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground">
              <th className="text-start p-2.5 font-bold">نوع المنتج</th>
              {channels.map((c) => (
                <th key={c} className="text-start p-2.5 font-bold">
                  {channelText(c)}
                </th>
              ))}
              <th className="text-start p-2.5 font-black">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p} className="border-t border-border/40 hover:bg-muted/20">
                <td className="p-2.5 font-semibold">{dash(p)}</td>
                {channels.map((c) => (
                  <td key={c} className="p-2.5 tabular-nums font-semibold">
                    {fmt(cell(p, c))}
                  </td>
                ))}
                <td className="p-2.5 tabular-nums font-black">{fmt(rowTotal(p))}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-border bg-primary/5 font-black">
              <td className="p-2.5">الإجمالي</td>
              {channels.map((c) => (
                <td key={c} className="p-2.5 tabular-nums">
                  {fmt(colTotal(c))}
                </td>
              ))}
              <td className="p-2.5 tabular-nums">{fmt(sumOf(rows, metric))}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- التسويات والغرامات (الصفحة القديمة) ---------- */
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
  if (!blocks.length) return <Empty />;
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

/* ---------- الصفحة ---------- */
export default function Finance() {
  const { filters, setFilters } = useUrlFilters();
  const [tab, setTab] = useState("table");
  // التاريخ بيتطبق بزرار "تطبيق التغييرات" زي الأصل
  const [draft, setDraft] = useState({});
  const from = draft.date_from ?? filters.date_from ?? "";
  const to = draft.date_to ?? filters.date_to ?? "";
  const changes = ["date_from", "date_to"].filter((k) => draft[k] !== undefined && draft[k] !== filters[k]).length;

  const { data, isLoading, isFetching, isError, error } = useApi("finance-table", getReport, {
    date_from: filters.date_from,
    date_to: filters.date_to,
    group_by: "channel",
    include_orders: "0",
    include_finance: "1",
  });
  const { rows, exact } = useMemo(() => buildRows(data), [data]);
  const f = data?.finance || {};

  return (
    <>
      <PageHeader icon={Wallet} title="الإحصائيات المالية" subtitle="الإيرادات والتكاليف حسب نوع المنتج والقناة" fetching={isFetching} />

      <Card className="p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Labeled label="من">
            <input type="date" className={field} value={from} onChange={(e) => setDraft((d) => ({ ...d, date_from: e.target.value }))} />
          </Labeled>
          <Labeled label="إلى">
            <input type="date" className={field} value={to} onChange={(e) => setDraft((d) => ({ ...d, date_to: e.target.value }))} />
          </Labeled>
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

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          ["table", "الجدول"],
          ["pivot", "الجدول المحوري"],
          ["settlements", "التسويات والغرامات"],
        ]}
      />

      {isError && <ErrorBox error={error} />}
      {isLoading ? (
        <Loading />
      ) : tab === "settlements" ? (
        <Settlements f={f} />
      ) : (
        <>
          {!exact && rows.length > 0 && (
            <p className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
              الـ API مش بيرجّع تفصيل «نوع المنتج» ولا (تكلفة التوصيل / المكافآت / الخصومات). المعروض حاليًا تجميع حسب القناة بالإيراد والتكلفة وعدد الطلبات فقط.
            </p>
          )}
          {rows.length === 0 ? <Empty /> : tab === "pivot" ? <PivotTable rows={rows} /> : <MainTable rows={rows} />}
        </>
      )}
    </>
  );
}
