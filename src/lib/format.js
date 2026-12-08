export const num = (v) => {
  const n = Number(String(v ?? 0).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
export const fmtNum = (v) => num(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const money = (v) => `${fmtNum(v)} ر.س`;
export const pct = (v) => `${fmtNum(v)}%`;
export const dash = (v) => (v === null || v === undefined || v === "" ? "—" : String(v));
export const nameOf = (o) =>
  o && typeof o === "object" ? o.name_ar || o.name || o.full_name || o.title || o.label || "" : o ?? "";

/** Very long names (bad data) would stretch native <select> dropdowns across the screen */
const clip = (s, max = 40) => (s.length > max ? `${s.slice(0, max)}…` : s);

/** { id|value, name|label } list, or { key: label } map → [{ value, label }] */
export const toOptions = (list) => {
  if (!list) return [];
  if (!Array.isArray(list) && typeof list === "object") {
    return Object.entries(list).map(([value, label]) => ({
      value: String(value),
      label: clip(typeof label === "object" ? nameOf(label) || String(value) : String(label)),
    }));
  }
  return list
    .map((o) => {
      if (typeof o !== "object" || o === null) return { value: String(o), label: String(o) };
      const value =
        o.value ?? o.id ?? o.kitchen_id ?? o.company_id ?? o.category_id ?? o.menu_id ?? o.package_id ??
        o.courier_id ?? o.org_id ?? o.team_id ?? o.zone_id ?? o.district_id ?? o.key ?? o.code;
      const label = o.label ?? o.name_ar ?? o.name ?? o.text ?? o.title ?? value;
      const archived = String(o.is_archived ?? o.archived ?? "0") === "1" ? " (مؤرشف)" : "";
      return value === undefined ? null : { value: String(value), label: clip(String(label)) + archived };
    })
    .filter(Boolean);
};

// ---- dates ----
const iso = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const DATE_PRESETS = [
  ["today", "اليوم", () => [iso(new Date()), iso(new Date())]],
  ["yesterday", "أمس", () => [iso(addDays(new Date(), -1)), iso(addDays(new Date(), -1))]],
  ["7d", "آخر 7 أيام", () => [iso(addDays(new Date(), -6)), iso(new Date())]],
  ["30d", "آخر 30 يوم", () => [iso(addDays(new Date(), -29)), iso(new Date())]],
  ["month", "هذا الشهر", () => {
    const n = new Date();
    return [iso(new Date(n.getFullYear(), n.getMonth(), 1)), iso(n)];
  }],
  ["last_month", "الشهر الماضي", () => {
    const n = new Date();
    return [iso(new Date(n.getFullYear(), n.getMonth() - 1, 1)), iso(new Date(n.getFullYear(), n.getMonth(), 0))];
  }],
  ["year", "هذه السنة", () => {
    const n = new Date();
    return [iso(new Date(n.getFullYear(), 0, 1)), iso(n)];
  }],
];

export const defaultRange = () => DATE_PRESETS.find((p) => p[0] === "month")[2]();
