import { lazy } from "react";
import {
  LayoutDashboard,
  Search,
  ClipboardList,
  UtensilsCrossed,
  Building2,
  Network,
  Users,
  ChefHat,
  BookOpen,
  Bike,
  MapPinned,
  Wallet,
  MessageSquareWarning,
  PackageX,
  PackageCheck,
  FileBarChart,
} from "lucide-react";

const Overview = lazy(() => import("@/pages/Overview"));
const Explorer = lazy(() => import("@/pages/Explorer"));
const Orders = lazy(() => import("@/pages/Orders"));
const Meals = lazy(() => import("@/pages/Meals"));
const GroupPage = lazy(() => import("@/pages/GroupPage"));
const Delivery = lazy(() => import("@/pages/Delivery"));
const Finance = lazy(() => import("@/pages/Finance"));
const Complaints = lazy(() => import("@/pages/Complaints"));
const ReadyReport = lazy(() => import("@/pages/ReadyReport"));

const group = (dim, title, subtitle, icon, selects) => (
  <GroupPage key={dim} dim={dim} title={title} subtitle={subtitle} icon={icon} selects={selects} />
);

export const NAV_GROUPS = [
  {
    title: "عام",
    items: [
      { path: "/", label: "نظرة عامة", icon: LayoutDashboard, element: <Overview /> },
      { path: "/explorer", label: "استعلام مخصص", icon: Search, element: <Explorer /> },
    ],
  },
  {
    title: "التشغيل",
    items: [
      { path: "/orders", label: "الطلبات", icon: ClipboardList, element: <Orders /> },
      { path: "/meals", label: "الوجبات", icon: UtensilsCrossed, element: <Meals /> },
      {
        path: "/menus",
        label: "المنيوهات",
        icon: BookOpen,
        element: group("menu", "إحصائيات المنيوهات", "أداء كل منيو في الفترة", BookOpen, ["kitchen_id", "company_id", "package_id"]),
      },
    ],
  },
  {
    title: "الشركات والعملاء",
    items: [
      {
        path: "/companies",
        label: "الشركات",
        icon: Building2,
        element: group("company", "إحصائيات الشركات", "طلبات وإيرادات كل شركة", Building2, ["company_id", "kitchen_id", "order_status", "channel"]),
      },
      {
        path: "/branches",
        label: "فروع الشركات",
        icon: Network,
        element: group("branch", "إحصائيات الفروع", "طلبات وإيرادات كل فرع", Network, ["company_id", "kitchen_id", "order_status"]),
      },
      {
        path: "/customers",
        label: "العملاء",
        icon: Users,
        element: group("customer", "إحصائيات العملاء", "طلبات وإنفاق كل عميل", Users, ["company_id", "package_id", "kitchen_id", "channel", "order_status"]),
      },
    ],
  },
  {
    title: "المطابخ",
    items: [
      {
        path: "/kitchens",
        label: "المطابخ",
        icon: ChefHat,
        element: group("kitchen", "إحصائيات المطابخ", "إنتاج وتكلفة وجودة كل مطبخ", ChefHat, ["kitchen_id", "company_id", "category_id", "order_status", "settlement_status"]),
      },
    ],
  },
  {
    title: "التوصيل",
    items: [
      { path: "/delivery", label: "المناديب والتوصيل", icon: Bike, element: <Delivery /> },
      {
        path: "/zones",
        label: "المناطق",
        icon: MapPinned,
        element: group("zone", "إحصائيات المناطق", "الطلبات والتسليم حسب منطقة التوصيل", MapPinned, ["zone_id", "org_id", "team_id", "courier_id", "order_status"]),
      },
    ],
  },
  {
    title: "المالية والجودة",
    items: [
      { path: "/finance", label: "المالية", icon: Wallet, element: <Finance /> },
      { path: "/complaints", label: "الشكاوى", icon: MessageSquareWarning, element: <Complaints /> },
    ],
  },
  {
    title: "تقارير جاهزة",
    items: [
      { path: "/reports/kitchen-meals", label: "وجبات المطابخ", icon: ChefHat, element: <ReadyReport key="km" id="kitchen-meals" /> },
      { path: "/reports/orders", label: "تقرير الطلبات", icon: FileBarChart, element: <ReadyReport key="o" id="orders" /> },
      { path: "/reports/collection", label: "التحصيل والتسوية", icon: Wallet, element: <ReadyReport key="c" id="collection" /> },
      { path: "/reports/unavailable", label: "وجبات غير متاحة", icon: PackageX, element: <ReadyReport key="u" id="unavailable" /> },
      { path: "/reports/pickup", label: "استلام الطلبات", icon: PackageCheck, element: <ReadyReport key="p" id="pickup" /> },
    ],
  },
];

export const ROUTES = NAV_GROUPS.flatMap((g) => g.items);
