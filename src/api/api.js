import axios from "axios";

export const config = {
  TOKEN_KEY: "DAILY_MEALS_QUERY_TOKEN",
  USER_KEY: "DAILY_MEALS_QUERY_USER",
  // Same backend the admin, delivery and kitchen dashboards use
  API_ROOT: "https://camp-coding.site/daily-yumz/",
  BASE_URL: "https://camp-coding.site/daily-yumz/admin/",
};

export const endpoints = {
  login: "auth/login.php",
  reports: "reports/reports.php",
  reportPages: "reports/report_pages.php",
  couriersReport: "reports/couriers_report.php",
  complaints: "complaints/read_complaint.php",
  queries: "reports/queries.php",
  // BASE_URL already ends in /admin/ → …/daily-yumz/admin/financials/income_statement.php
  income_statement: "financials/income_statement.php",
};

export const api = axios.create({ baseURL: config.BASE_URL });

api.interceptors.request.use((req) => {
  const token = localStorage.getItem(config.TOKEN_KEY);
  if (token) req.headers.Authorization = `Bearer ${token}`;
  return req;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status == 401) {
      localStorage.removeItem(config.TOKEN_KEY);
      localStorage.removeItem(config.USER_KEY);
      window.location.replace("/login");
    }
    return Promise.reject(error);
  },
);

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

// The API answers { status: false|"error", message } on errors
const unwrap = (res, fallback) => {
  const d = res?.data;
  if (d && d.status !== undefined && !["success", "1", 1, true].includes(d.status)) {
    // An expired / invalid token comes back as 200 + "انتهت الجلسة"
    if (typeof d.message === "string" && d.message.includes("انتهت الجلسة")) {
      localStorage.removeItem(config.TOKEN_KEY);
      localStorage.removeItem(config.USER_KEY);
      window.location.replace("/login");
    }
    throw new Error(typeof d.message === "string" ? d.message : fallback);
  }
  return d;
};

/** Drops empty filters so the API treats them as "all" */
export const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== "" && v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0),
    ),
  );

export const login = async (body) => {
  const res = await api.post(endpoints.login, body);
  const d = unwrap(res, "فشل تسجيل الدخول، تأكد من البيانات");
  if (!d?.token) throw new Error(typeof d?.message === "string" ? d.message : "فشل تسجيل الدخول");
  localStorage.setItem(config.TOKEN_KEY, d.token);
  localStorage.setItem(config.USER_KEY, JSON.stringify(d.message || {}));
  return d;
};

export const logout = () => {
  localStorage.removeItem(config.TOKEN_KEY);
  localStorage.removeItem(config.USER_KEY);
  window.location.replace("/login");
};

export const currentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(config.USER_KEY) || "null");
  } catch {
    return null;
  }
};

/**
 * admin/reports/reports.php — general statistics
 * filters: date_from, date_to, kitchen_id, company_id, category_id, menu_id, package_id, courier_id,
 *          org_id, team_id, zone_id, order_status, channel, settlement_status, search, failed_only,
 *          group_by, include_orders, include_finance
 */
export const getReport = async (params = {}) => {
  const res = await api.post(endpoints.reports, clean(params));
  const d = unwrap(res, "فشل تحميل الإحصائيات");
  const body = Object.keys(obj(d?.message)).length ? d.message : d;
  return {
    summary: obj(body.summary),
    days: arr(body.days),
    meals: arr(body.meals),
    groups: arr(body.groups),
    orders: arr(body.orders),
    productTypes: arr(body.product_types),
    finance: body.finance && typeof body.finance === "object" ? body.finance : null,
    filterOptions: obj(body.filter_options),
  };
};

/** admin/reports/report_pages.php — { report, company_id, kitchen_id, order_status, date_from, date_to, search, page, limit } */
export const getReportPage = async (params = {}) => {
  const res = await api.post(endpoints.reportPages, clean(params));
  const d = unwrap(res, "فشل تحميل التقرير");
  const fo = obj(d?.filter_options);
  const rows = arr(d?.message).length ? arr(d.message) : arr(d?.data);
  return {
    rows,
    total: Number(d?.total ?? rows.length) || 0,
    cards: obj(d?.cards),
    filterOptions: {
      companies: arr(fo.companies),
      kitchens: arr(fo.kitchens),
      order_statuses: arr(fo.order_statuses),
    },
  };
};

/** admin/reports/couriers_report.php */
export const getCouriersReport = async (params = {}) => {
  const res = await api.post(endpoints.couriersReport, clean(params));
  const d = unwrap(res, "فشل تحميل تقرير التوصيل");
  const body = d?.message && typeof d.message === "object" && !Array.isArray(d.message) ? d.message : d;
  let rows = [];
  for (const v of [Array.isArray(d?.message) ? d.message : null, body?.data, body?.couriers, body?.rows]) {
    if (Array.isArray(v) && v.length) {
      rows = v;
      break;
    }
  }
  return {
    rows,
    summary: obj(body?.summary),
    zones: arr(body?.zones),
    byOrg: arr(body?.by_org),
    byTeam: arr(body?.by_team),
    filterOptions: obj(body?.filter_options),
  };
};

/** admin/complaints/read_complaint.php — { page, limit, search, complaint_status, complaint_type, priority } */
export const getComplaints = async (params = {}) => {
  const res = await api.post(endpoints.complaints, clean(params));
  const d = unwrap(res, "فشل تحميل الشكاوى");
  const list = arr(d?.message).length ? d.message : arr(d?.data).length ? d.data : arr(d?.complaints);
  return { rows: list, total: Number(d?.total ?? d?.count ?? list.length) || 0 };
};

/** admin/reports/queries.php — { query: "options" | "kitchens" | "couriers" | "companies" | <extra query>, ...filters } */
export const getQueries = async (params = {}) => {
  const res = await api.post(endpoints.queries, clean(params));
  return unwrap(res, "فشل تحميل التقرير");
};

/** admin/reports/analytics.php — { action: options | overview | explore | page | widgets_list | widget_data | widget_save | widget_delete, ...filters } */
export const analytics = async (body = {}) => {
  const res = await api.post("reports/analytics.php", clean(body));
  return unwrap(res, "فشل تحميل الإحصائيات");
};

/**
 * admin/financials/income_statement.php
 * body: { year, quarter } | { from, to }, manual?: { key: amount }, action: "data" | "export"
 */
export const getIncomeStatement = async (body = {}) => {
  const res = await api.post(endpoints.income_statement, { ...body, action: "data" });
  const d = unwrap(res, "فشل تحميل قائمة الدخل");
  return {
    period: obj(d?.period),
    manualKeys: arr(d?.manual_keys),
    sections: arr(d?.sections),
  };
};

/** Same body with action = "export": the answer is an xlsx blob (or JSON with a message on error) */
export const exportIncomeStatement = async (body = {}, label = "") => {
  const res = await api.post(endpoints.income_statement, { ...body, action: "export" }, { responseType: "blob" });
  const blob = res.data;
  const type = String(res.headers?.["content-type"] || blob?.type || "");
  if (type.includes("application/json")) {
    let msg = "فشل تصدير الملف";
    try {
      const j = JSON.parse(await blob.text());
      if (typeof j?.message === "string") msg = j.message;
    } catch {
      /* keep the default message */
    }
    throw new Error(msg);
  }
  const cd = String(res.headers?.["content-disposition"] || "");
  const m = cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="?([^";]+)"?/i);
  const name = m ? decodeURIComponent(m[1].trim()) : `Financial Statements ${label}`.trim() + ".xlsx";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
};
