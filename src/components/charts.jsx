import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtNum } from "@/lib/format";
import { Empty } from "@/components/ui";
import { useIsMobile } from "@/hooks/useMedia";

// short axis numbers on phones: 12,500 → 12.5K
const compact = (v) => {
  const n = Number(v);
  if (Math.abs(n) >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${+(n / 1_000).toFixed(1)}K`;
  return fmtNum(n);
};

const PRIMARY = "#3c7935";
const AXIS = { fontSize: 11, fill: "#64748b", fontFamily: "Cairo" };

function Tip({ active, payload, label, format = fmtNum, metricLabel }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-md text-xs" dir="rtl">
      <p className="font-black mb-1">{label}</p>
      <p className="text-muted-foreground">
        {metricLabel}: <span className="font-black text-foreground tabular-nums">{format(payload[0].value)}</span>
      </p>
    </div>
  );
}

/** Change over time — one series */
export function TrendChart({ data, x = "label", y, metricLabel, format, height = 260 }) {
  const mobile = useIsMobile();
  if (!data?.length) return <Empty />;
  return (
    <div dir="ltr" style={{ height: mobile ? Math.min(height, 210) : height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.22} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#e5e7eb" strokeDasharray="0" vertical={false} />
          <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={{ stroke: "#e5e7eb" }} reversed minTickGap={mobile ? 28 : 16} />
          <YAxis
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            orientation="right"
            tickFormatter={mobile ? compact : fmtNum}
            width={mobile ? 40 : 56}
          />
          <Tooltip content={<Tip metricLabel={metricLabel} format={format} />} cursor={{ stroke: "#94a3b8", strokeWidth: 1 }} />
          <Area
            type="monotone"
            dataKey={y}
            stroke={PRIMARY}
            strokeWidth={2}
            fill="url(#trendFill)"
            dot={data.length <= (mobile ? 14 : 31) ? { r: 3, fill: PRIMARY, strokeWidth: 0 } : false}
            activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranking — horizontal bars, largest first, top `limit` */
export function RankChart({ data, label = "label", value, metricLabel, format, limit = 10 }) {
  const mobile = useIsMobile();
  const maxChars = mobile ? 12 : 20;
  const rows = [...(data || [])]
    .filter((r) => Number(r[value]) !== 0)
    .sort((a, b) => Number(b[value]) - Number(a[value]))
    .slice(0, limit);
  if (!rows.length) return <Empty />;
  const height = Math.max(120, rows.length * 34 + 24);
  return (
    <div dir="ltr" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 4 }} barCategoryGap={8}>
          <CartesianGrid stroke="#e5e7eb" horizontal={false} />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} reversed tickFormatter={mobile ? compact : fmtNum} />
          <YAxis
            type="category"
            dataKey={label}
            orientation="right"
            tick={{ ...AXIS, fill: "#334155" }}
            tickLine={false}
            axisLine={false}
            width={mobile ? 92 : 130}
            tickFormatter={(v) => (String(v).length > maxChars ? `${String(v).slice(0, maxChars - 1)}…` : v)}
          />
          <Tooltip content={<Tip metricLabel={metricLabel} format={format} />} cursor={{ fill: "rgba(60,121,53,0.06)" }} />
          <Bar dataKey={value} fill={PRIMARY} radius={[4, 0, 0, 4]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Share of a whole as labelled meter rows (used for status breakdowns) */
export function ShareBars({ rows, format = fmtNum }) {
  const total = rows.reduce((s, r) => s + Number(r.value || 0), 0);
  if (!total) return <Empty />;
  return (
    <div className="space-y-2.5">
      {rows.map((r) => {
        const p = (Number(r.value || 0) / total) * 100;
        return (
          <div key={r.label} className="space-y-1" title={`${r.label}: ${format(r.value)}`}>
            <div className="flex justify-between text-xs">
              <span className="font-bold">{r.label}</span>
              <span className="tabular-nums text-muted-foreground">
                {format(r.value)} · {p.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${p}%`, background: r.color || PRIMARY }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
