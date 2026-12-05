import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FileSpreadsheet, Search } from "lucide-react";
import { Button } from "@/components/ui";
import { field } from "@/components/FiltersBar";
import { dash } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useIsSmall } from "@/hooks/useMedia";

/** Phones / tablets: one card per row — first column as the title, the rest as label/value pairs */
function RowCards({ rows, columns }) {
  if (!rows.length) return <p className="p-8 text-center text-xs text-muted-foreground">لا توجد بيانات</p>;
  const [head, ...rest] = columns;
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="rounded-xl border border-border/60 p-3 space-y-2">
          <p className="text-xs font-black">{head.cell ? head.cell(r) : dash(head.value(r))}</p>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {rest.map((c) => (
              <div key={c.key} className="min-w-0">
                <dt className="text-[10px] text-muted-foreground font-bold">{c.label}</dt>
                <dd className={cn("text-xs font-semibold break-words", c.numeric && "tabular-nums")}>
                  {c.cell ? c.cell(r) : dash(c.value(r))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/**
 * Client-side table: search, sort, paging and Excel export.
 * columns: [{ key, label, value: (row) => primitive (sort/search/export), cell?: (row) => node, numeric? }]
 */
export default function DataTable({ columns, rows, fileName = "export", pageSize: desktopPageSize = 15, searchable = true }) {
  const small = useIsSmall();
  const pageSize = small ? 8 : desktopPageSize;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(null); // { key, dir }
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    let list = rows || [];
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      list = list.filter((r) => columns.some((c) => String(c.value(r) ?? "").toLowerCase().includes(s)));
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      list = [...list].sort((a, b) => {
        const x = col.value(a);
        const y = col.value(b);
        const nx = Number(x);
        const ny = Number(y);
        const cmp = !isNaN(nx) && !isNaN(ny) && x !== "" && y !== "" ? nx - ny : String(x ?? "").localeCompare(String(y ?? ""), "ar");
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, q, sort, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * pageSize, current * pageSize + pageSize);

  const exportExcel = () => {
    const data = [columns.map((c) => c.label), ...filtered.map((r) => columns.map((c) => c.value(r) ?? ""))];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws["!views"] = [{ RTL: true }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data");
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  };

  const toggleSort = (key) =>
    setSort((s) => (s?.key !== key ? { key, dir: "desc" } : s.dir === "desc" ? { key, dir: "asc" } : null));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {searchable && (
          <div className="relative flex-1 min-w-40 sm:flex-none">
            <Search className="size-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              className={cn(field, "ps-8 w-full sm:w-56")}
              placeholder="بحث في الجدول..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
            />
          </div>
        )}
        <span className="text-[11px] text-muted-foreground">{filtered.length} صف</span>
        <Button variant="outline" onClick={exportExcel} disabled={!filtered.length} className="ms-auto text-emerald-700 border-emerald-300">
          <FileSpreadsheet className="size-4" /> Excel
        </Button>
      </div>

      {small && (
        // sorting stays available on phones through a select
        <select
          className={cn(field, "w-full")}
          value={sort ? `${sort.key}:${sort.dir}` : ""}
          onChange={(e) => {
            const [key, dir] = e.target.value.split(":");
            setSort(key ? { key, dir } : null);
            setPage(0);
          }}
        >
          <option value="">الترتيب: الافتراضي</option>
          {columns.map((c) => (
            <optgroup key={c.key} label={c.label}>
              <option value={`${c.key}:desc`}>{c.label} — من الأكبر</option>
              <option value={`${c.key}:asc`}>{c.label} — من الأصغر</option>
            </optgroup>
          ))}
        </select>
      )}

      {small ? (
        <RowCards rows={visible} columns={columns} />
      ) : (
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground">
              {columns.map((c) => (
                <th key={c.key} className="text-start p-2.5 font-bold whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground">
                    {c.label}
                    {sort?.key === c.key && (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="p-8 text-center text-muted-foreground">
                  لا توجد بيانات
                </td>
              </tr>
            )}
            {visible.map((r, i) => (
              <tr key={i} className="border-t border-border/40 hover:bg-muted/20">
                {columns.map((c) => (
                  <td key={c.key} className={cn("p-2.5 font-semibold", c.numeric && "tabular-nums whitespace-nowrap")}>
                    {c.cell ? c.cell(r) : dash(c.value(r))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <Button variant="outline" className="h-8 px-2" disabled={current === 0} onClick={() => setPage(current - 1)}>
            <ChevronRight className="size-4" />
          </Button>
          <span className="tabular-nums">
            {current + 1} / {pages}
          </span>
          <Button variant="outline" className="h-8 px-2" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            <ChevronLeft className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
