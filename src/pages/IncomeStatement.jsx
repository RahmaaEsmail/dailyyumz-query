import { Fragment, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ChevronDown, Download, FileSpreadsheet, Loader2, RotateCw, X } from "lucide-react";
import { exportIncomeStatement } from "@/api/api";
import { useIncomeStatement } from "@/hooks/useIncomeStatement";
import { Labeled, field } from "@/components/FiltersBar";
import { Button, Card, Empty, PageHeader, Section, Tabs } from "@/components/ui";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

const MANUAL_LABELS = {
  salaries: "المرتبات",
  supervisor_salaries: "مرتبات المشرفين",
  salaries_egypt: "مرتبات مصر",
  marketing: "التسويق",
  tech_tools: "أدوات تقنية",
  rent: "الإيجار",
  other_expenses_egypt: "مصاريف أخرى مصر",
  misc_expenses: "مصاريف متنوعة",
  administration: "مصاريف إدارية",
  bank_charges: "رسوم بنكية",
  customer_support: "خدمة العملاء",
  depreciation: "الإهلاك",
  packaging_b2c: "تغليف B2C",
  packaging_b2b: "تغليف B2B",
  packaging_catering: "تغليف الكاترينج",
  citc_b2c: "CITC B2C",
  citc_b2b: "CITC B2B",
  citc_catering: "CITC الكاترينج",
  delivery_catering: "توصيل الكاترينج",
  delivery_services_cost: "تكلفة خدمات التوصيل",
  delivery_services_revenue: "إيراد خدمات التوصيل",
  refunds_b2b: "مستردات B2B",
  discounts_b2b: "خصومات B2B",
  discounts_catering: "خصومات الكاترينج",
  other_revenues: "إيرادات أخرى",
};

const QUARTERS = [1, 2, 3, 4];
const now = new Date();
const CUR_YEAR = now.getFullYear();
const CUR_Q = Math.floor(now.getMonth() / 3) + 1;
const YEARS = Array.from({ length: 6 }, (_, i) => CUR_YEAR + 1 - i);

/* ---------------- number formatting ---------------- */
const isBlank = (v) => v === null || v === undefined || v === "";
const paren = (n, digits) => {
  const s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return n < 0 ? `(${s})` : s;
};
/** Value column: thousands, no decimals, negatives in (), zero as "-"; "%" → one decimal + % */
const fmtValue = (v, unit) => {
  if (isBlank(v)) return "—";
  const n = num(v);
  if (unit === "%") return n === 0 ? "-" : `${paren(n, 1)}%`;
  return Math.round(n) === 0 ? "-" : paren(Math.round(n), 0);
};
/** CPD column: one decimal, null → "—" */
const fmtCpd = (v) => {
  if (isBlank(v)) return "—";
  const n = num(v);
  return n === 0 ? "-" : paren(n, 1);
};

/* ---------------- manual amounts in localStorage ---------------- */
const storageKey = (p) => (p.year ? `income_manual_${p.year}_Q${p.quarter}` : `income_manual_${p.from}_${p.to}`);
const loadManual = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
};
/** only numeric, non-empty entries go to the API */
const cleanManual = (m) =>
  Object.fromEntries(Object.entries(m).filter(([, v]) => v !== "" && v !== null && Number.isFinite(Number(v))).map(([k, v]) => [k, Number(v)]));

/* ---------------- table ---------------- */
const isEbitda = (label) => /ebitda/i.test(String(label || ""));

function LineRow({ line, level, total }) {
  const ebitda = isEbitda(line.label);
  return (
    <tr
      className={cn(
        "border-b border-border/40",
        total && "bg-muted/50 border-t-2 border-t-border",
        ebitda && "border-t-2 border-t-foreground/60 border-b-4 border-b-foreground/60 border-double",
      )}
    >
      <td
        className={cn("py-2 pe-3 whitespace-nowrap", (line.bold || total || ebitda) && "font-black")}
        style={{ paddingInlineStart: total ? 12 : level === 2 ? 40 : 24 }}
      >
        {line.label}
      </td>
      <td className="py-2 px-3 text-center text-muted-foreground">{line.unit || ""}</td>
      <td className={cn("py-2 px-3 text-end tabular-nums whitespace-nowrap", (line.bold || total || ebitda) && "font-black", num(line.value) < 0 && "text-red-600")}>
        {fmtValue(line.value, line.unit)}
      </td>
      <td className="py-2 px-3 text-end tabular-nums whitespace-nowrap text-red-600">{fmtCpd(line.cpd)}</td>
    </tr>
  );
}

function StatementTable({ sections }) {
  return (
    <div dir="ltr" className="overflow-x-auto rounded-xl border border-border/60">
      <table className="w-full min-w-[560px] text-xs">
        <thead>
          <tr className="bg-muted/60 text-muted-foreground">
            <th className="py-2.5 px-3 text-start font-black">Item</th>
            <th className="py-2.5 px-3 text-center font-black w-20">Unit</th>
            <th className="py-2.5 px-3 text-end font-black w-36">Value</th>
            <th className="py-2.5 px-3 text-end font-black w-28">CPD</th>
          </tr>
        </thead>
        <tbody>
          {sections.map((s, si) => (
            <Fragment key={`${s.title}-${si}`}>
              <tr className="bg-primary/10">
                <td colSpan={4} className="py-2.5 px-3 font-black text-sm text-primary">
                  {s.title}
                </td>
              </tr>
              {(s.groups || []).map((g, gi) => {
                const hasName = String(g.name ?? "").trim() !== "";
                return (
                  <Fragment key={`${si}-g${gi}`}>
                    {hasName && (
                      <tr className="border-b border-border/40">
                        <td colSpan={4} className="py-2 pe-3 font-black" style={{ paddingInlineStart: 16 }}>
                          {g.name}
                        </td>
                      </tr>
                    )}
                    {(g.lines || []).map((l, li) => (
                      <LineRow key={`${si}-${gi}-${l.row ?? li}`} line={l} level={hasName ? 2 : 1} />
                    ))}
                  </Fragment>
                );
              })}
              {(s.totals || []).map((t, ti) => (
                <LineRow key={`${si}-t${t.row ?? ti}`} line={t} total />
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const TableSkeleton = () => (
  <div className="rounded-xl border border-border/60 p-3 space-y-2.5 animate-pulse" aria-label="جاري التحميل">
    {Array.from({ length: 12 }, (_, i) => (
      <div key={i} className="flex gap-3">
        <div className={cn("h-4 rounded bg-muted", i % 5 === 0 ? "w-1/3" : "w-1/2")} />
        <div className="h-4 rounded bg-muted w-12 ms-auto" />
        <div className="h-4 rounded bg-muted w-24" />
        <div className="h-4 rounded bg-muted w-16" />
      </div>
    ))}
  </div>
);

/* ---------------- manual expenses card ---------------- */
function ManualCard({ keys, values, onChange, onApply, dirty, busy }) {
  const [open, setOpen] = useState(false);
  if (!keys.length) return null;
  return (
    <Card className="p-3 sm:p-4">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between gap-2 cursor-pointer">
        <span className="text-sm font-black">مصاريف يدوية</span>
        <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
          {Object.keys(cleanManual(values)).length} بند متعبّي
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="text-[11px] text-muted-foreground">مبالغ بالريال للبنود اللي مالهاش داتا في النظام. بتتحفظ على الجهاز ده لكل فترة لوحدها.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {keys.map((k) => (
              <Labeled key={k} label={MANUAL_LABELS[k] || k}>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  className={cn(field, "w-full text-end")}
                  value={values[k] ?? ""}
                  placeholder="0"
                  onChange={(e) => onChange(k, e.target.value)}
                />
              </Labeled>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={onApply} disabled={!dirty || busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} تطبيق
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ---------------- page ---------------- */
export default function IncomeStatement() {
  const [mode, setMode] = useState("quarter");
  const [year, setYear] = useState(CUR_YEAR);
  const [quarter, setQuarter] = useState(CUR_Q);
  const [from, setFrom] = useState(`${CUR_YEAR}-01-01`);
  const [to, setTo] = useState(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  const [range, setRange] = useState({ from, to }); // custom range applies on "تطبيق"

  const period = useMemo(
    () => (mode === "quarter" ? { year: Number(year), quarter } : { from: range.from, to: range.to }),
    [mode, year, quarter, range],
  );
  const key = storageKey(period);

  // draft = what's typed in the inputs; applied = what's sent to the API
  // both are tagged with the period key, so switching period reads that period's saved values in the same render
  const [draftState, setDraftState] = useState({ key: "", values: {} });
  const [appliedState, setAppliedState] = useState({ key: "", values: {} });
  const applied = useMemo(() => (appliedState.key === key ? appliedState.values : loadManual(key)), [appliedState, key]);
  const draft = draftState.key === key ? draftState.values : applied;
  const setDraft = (fn) => setDraftState({ key, values: fn(draft) });
  const setApplied = (values) => setAppliedState({ key, values });

  const manual = useMemo(() => cleanManual(applied), [applied]);
  const params = useMemo(() => ({ ...period, manual }), [period, manual]);
  const { data, isLoading, isFetching, isError, error, refetch } = useIncomeStatement(params, {
    enabled: mode === "quarter" || Boolean(range.from && range.to),
  });

  const sections = data?.sections || [];
  const label = data?.period?.label || (period.year ? `Q${period.quarter}, ${period.year}` : `${period.from} → ${period.to}`);
  const dirty = JSON.stringify(cleanManual(draft)) !== JSON.stringify(manual);

  const applyManual = () => {
    const m = cleanManual(draft);
    localStorage.setItem(key, JSON.stringify(m));
    setApplied(m);
  };

  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const doExport = async () => {
    setExporting(true);
    try {
      // export with what's currently typed, so the file matches the inputs
      await exportIncomeStatement({ ...period, manual: cleanManual(draft) }, label);
    } catch (e) {
      setToast(e?.message || "فشل تصدير الملف");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <PageHeader icon={FileSpreadsheet} title="قائمة الدخل" subtitle={label} fetching={isFetching && !isLoading} />
        <Button onClick={doExport} disabled={exporting || isLoading} className="self-start sm:self-auto">
          {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} تصدير Excel
        </Button>
      </div>

      <Card className="p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Tabs
            value={mode}
            onChange={setMode}
            tabs={[
              ["quarter", "ربع سنوي"],
              ["custom", "فترة مخصصة"],
            ]}
          />
          {mode === "quarter" ? (
            <>
              <Labeled label="السنة">
                <select className={cn(field, "w-28")} value={year} onChange={(e) => setYear(Number(e.target.value))}>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </Labeled>
              <Labeled label="الربع">
                <div className="flex gap-1.5" dir="ltr">
                  {QUARTERS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuarter(q)}
                      className={cn(
                        "h-9 w-11 rounded-xl text-xs font-black cursor-pointer transition-colors",
                        quarter === q ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Q{q}
                    </button>
                  ))}
                </div>
              </Labeled>
            </>
          ) : (
            <>
              <Labeled label="من">
                <input type="date" className={field} value={from} onChange={(e) => setFrom(e.target.value)} />
              </Labeled>
              <Labeled label="إلى">
                <input type="date" className={field} value={to} onChange={(e) => setTo(e.target.value)} />
              </Labeled>
              <Button
                disabled={!from || !to || from > to || (from === range.from && to === range.to)}
                onClick={() => setRange({ from, to })}
              >
                <Check className="size-4" /> تطبيق
              </Button>
              {from && to && from > to && <span className="text-[11px] text-red-600 font-bold">تاريخ البداية بعد تاريخ النهاية</span>}
            </>
          )}
        </div>
      </Card>

      {/* <ManualCard
        keys={data?.manualKeys || []}
        values={draft}
        onChange={(k, v) => setDraft((d) => ({ ...d, [k]: v }))}
        onApply={applyManual}
        dirty={dirty}
        busy={isFetching}
      /> */}

      <Section title={`Income Statement · ${label}`} icon={FileSpreadsheet}>
        {isLoading ? (
          <TableSkeleton />
        ) : isError && !sections.length ? (
          <div className="py-8 flex flex-col items-center gap-3 text-center">
            <p className="flex items-center gap-2 text-xs font-bold text-red-600">
              <AlertCircle className="size-4 shrink-0" />
              {error?.response?.data?.message || error?.message || "تعذر تحميل قائمة الدخل"}
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              <RotateCw className="size-4" /> إعادة المحاولة
            </Button>
          </div>
        ) : !sections.length ? (
          <Empty text="لا توجد بيانات لهذه الفترة" />
        ) : (
          <StatementTable sections={sections} />
        )}
      </Section>

      {toast && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-50 sm:max-w-sm flex items-start gap-2 rounded-xl bg-red-600 text-white text-xs font-bold px-4 py-3 shadow-lg" role="alert">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <span className="flex-1">{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer opacity-80 hover:opacity-100" aria-label="إغلاق">
            <X className="size-4" />
          </button>
        </div>
      )}
    </>
  );
}
