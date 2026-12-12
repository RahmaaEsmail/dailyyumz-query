import { Suspense, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LogOut, Menu, X } from "lucide-react";
import { NAV_GROUPS, ROUTES } from "@/routes";
import CustomStats from "@/components/CustomStats";
import AnalyticsWidgets, { WIDGET_PAGES } from "@/components/AnalyticsWidgets";
import { currentUser, logout } from "@/api/api";
import { cn } from "@/lib/utils";
import { Loading } from "@/components/ui";

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname, search } = useLocation();
  const user = currentUser();

  // keep the date range when moving between pages
  const params = new URLSearchParams(search);
  const carry = new URLSearchParams();
  ["date_from", "date_to"].forEach((k) => params.get(k) && carry.set(k, params.get(k)));
  const qs = carry.toString() ? `?${carry}` : "";
  const current = ROUTES.find((r) => r.path === pathname);

  return (
    <div dir="rtl" className="min-h-screen flex bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-40 w-72 max-w-[85vw] lg:w-64 bg-sidebar text-sidebar-foreground flex flex-col lg:sticky lg:top-0 lg:h-screen",
          // closed on phones/tablets: removed (an off-screen drawer would widen the page and let it pan sideways)
          open ? "shadow-2xl" : "max-lg:hidden",
        )}
      >
        <div className="p-4 flex items-center gap-2 border-b border-white/15">
          {/* Same brand block as the Daily Yumz admin sidebar: "D" badge + logo */}
          <div className="flex-1 flex items-center gap-3 rounded-2xl bg-white px-3 py-2 shadow-sm">
            <div className="size-10 rounded-2xl bg-gradient-to-br from-primary to-emerald-600 flex items-center justify-center text-primary-foreground shadow-lg shadow-primary/20 shrink-0">
              <div className="size-6 rounded-full border border-white flex items-center justify-center text-sm font-black">D</div>
            </div>
            <div className="min-w-0 flex-1">
              {/* the PNG has wide white margins: contain + scale crops them away */}
              <div className="h-11 overflow-hidden flex items-center justify-center">
                <img src="/images/new-logo.png" alt="Daily Yumz" className="h-full w-full object-contain scale-[2.4]" />
              </div>
              <p className="text-[10px] font-bold text-muted-foreground text-center mt-0.5">Query Dashboard</p>
            </div>
          </div>
          <button type="button" className="lg:hidden cursor-pointer" onClick={() => setOpen(false)}>
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-4">
          {NAV_GROUPS.map((g) => (
            <div key={g.title} className="space-y-1">
              <p className="px-3 text-[10px] font-black text-white/60">{g.title}</p>
              {g.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path + qs}
                  end={item.path === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors",
                      isActive ? "bg-white text-primary" : "text-white/90 hover:bg-white/10",
                    )
                  }
                >
                  <item.icon className="size-4" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="p-3 border-t border-white/15">
          <p className="px-3 text-[11px] text-white/75 truncate mb-2">{user?.name || user?.email || ""}</p>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="size-4" /> تسجيل الخروج
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex-1 min-w-0">
        {/* phones / tablets: top bar with menu button, current page and logo */}
        <header className="lg:hidden sticky top-0 z-20 bg-card/95 backdrop-blur border-b border-border px-3 h-14 flex items-center gap-2">
          <button type="button" onClick={() => setOpen(true)} className="cursor-pointer p-2 -ms-1 rounded-xl hover:bg-muted" aria-label="القائمة">
            <Menu className="size-5" />
          </button>
          <span className="font-black text-sm truncate flex-1">{current?.label || "Query Dashboard"}</span>
          <div className="h-9 w-20 overflow-hidden flex items-center justify-center shrink-0">
            <img src="/images/new-logo.png" alt="Daily Yumz" className="h-full w-full object-contain scale-[2.4]" />
          </div>
        </header>
        <main key={pathname} className="p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-5 max-w-[1600px] mx-auto overflow-x-hidden">
          <Suspense fallback={<Loading text="جاري التحميل..." />}>
            <Outlet />
            {/* statistics the user added to this page */}
            {WIDGET_PAGES[pathname] ? (
              <AnalyticsWidgets key={pathname} page={WIDGET_PAGES[pathname]} />
            ) : (
              <CustomStats key={pathname} pageKey={pathname} />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
