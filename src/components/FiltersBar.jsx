import { useEffect, useState } from "react";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { DATE_PRESETS, defaultRange, toOptions } from "@/lib/format";
import { useIsSmall } from "@/hooks/useMedia";
import { cn } from "@/lib/utils";

export const field =
  "h-9 px-3 rounded-xl bg-muted/40 border border-border/70 text-xs font-bold focus:outline-none focus:border-primary";

/** [key, label, optionsKey | options[]] → [{ value, label }] */
const resolveOptions = (src, options) =>
  Array.isArray(src) && src.length && src[0]?.value !== undefined && src[0]?.label !== undefined
    ? src
    : toOptions(typeof src === "string" ? options[src] : src);

/**
 * Filters shown at the top of every page.
 * selects: [[key, label, optionsKey | options[]]] — a select is hidden when it has no options.
 * extra: more controls (rendered after the selects).
 * On phones / tablets the panel folds into one button that shows how many filters are active.
 */
export default function FiltersBar({ filters, setFilters, reset, options = {}, selects = [], dates = true, search = true, extra }) {
  const small = useIsSmall();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(filters.search || "");

  // debounce the search box into the URL
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.search || "") !== q.trim()) setFilters({ search: q.trim() });
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  useEffect(() => setQ(filters.search || ""), [filters.search]);

  const set = (k) => (e) => setFilters({ [k]: e.target.value });
  const activePreset = DATE_PRESETS.find(([, , fn]) => {
    const [a, b] = fn();
    return a === filters.date_from && b === filters.date_to;
  });

  // how many filters differ from "all" (+1 when the period is not the default month)
  const [defFrom, defTo] = defaultRange();
  const activeCount =
    selects.filter(([k]) => filters[k]).length +
    (filters.search ? 1 : 0) +
    (dates && (filters.date_from !== defFrom || filters.date_to !== defTo) ? 1 : 0);
  const periodText = dates
    ? activePreset?.[1] || [filters.date_from, filters.date_to].filter(Boolean).join(" ← ")
    : "";

  const showBody = !small || open;

  return (
    <Card className="p-3 sm:p-4 space-y-3">
      <button
        type="button"
        onClick={() => small && setOpen(!open)}
        className={cn("w-full flex items-center gap-2 text-xs font-black text-start", small && "cursor-pointer")}
      >
        <SlidersHorizontal className="size-4 text-primary shrink-0" />
        الفلاتر
        {activeCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px]">{activeCount}</span>
        )}
        {small && periodText && <span className="text-[11px] font-bold text-muted-foreground truncate">· {periodText}</span>}
        {small && <ChevronDown className={cn("size-4 ms-auto shrink-0 transition-transform", open && "rotate-180")} />}
      </button>

      {showBody && (
        <>
          {dates && (
            // phones: one scrolling row; larger screens: wraps
            <div className="flex gap-1.5 overflow-x-auto sm:flex-wrap -mx-1 px-1 pb-1 sm:pb-0">
              {DATE_PRESETS.map(([id, label, fn]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    const [date_from, date_to] = fn();
                    setFilters({ date_from, date_to });
                  }}
                  className={cn(
                    "shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors whitespace-nowrap",
                    activePreset?.[0] === id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card border-border/70 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
            {dates && (
              <>
                <Labeled label="من تاريخ">
                  <input type="date" className={cn(field, "w-full")} value={filters.date_from || ""} onChange={set("date_from")} />
                </Labeled>
                <Labeled label="إلى تاريخ">
                  <input type="date" className={cn(field, "w-full")} value={filters.date_to || ""} onChange={set("date_to")} />
                </Labeled>
              </>
            )}
            {selects.map(([k, label, src]) => {
              const opts = resolveOptions(src, options);
              if (!opts.length && !filters[k]) return null;
              return (
                <Labeled key={k} label={label}>
                  <select className={cn(field, "w-full sm:w-auto sm:min-w-32")} value={filters[k] || ""} onChange={set(k)}>
                    <option value="">الكل</option>
                    {opts.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Labeled>
              );
            })}
            {extra}
            {search && (
              <Labeled label="بحث" className="col-span-2 sm:min-w-48 sm:flex-1 sm:max-w-72">
                <input className={cn(field, "w-full")} value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب للبحث..." />
              </Labeled>
            )}
            <Button variant="ghost" onClick={reset} className="col-span-2 sm:ms-auto border border-dashed border-border sm:border-0">
              <RotateCcw className="size-3.5" /> إعادة تعيين
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

export const Labeled = ({ label, children, className }) => (
  <div className={cn("space-y-1 min-w-0", className)}>
    <label className="text-[10px] font-bold text-muted-foreground block">{label}</label>
    {children}
  </div>
);
