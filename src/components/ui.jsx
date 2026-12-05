import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const Card = ({ className, ...p }) => (
  <div className={cn("rounded-2xl border border-border/60 bg-card text-card-foreground shadow-2xs", className)} {...p} />
);

export const Section = ({ title, icon: Icon, actions, children, className }) => (
  <Card className={cn("p-3 sm:p-4 min-w-0", className)}>
    {(title || actions) && (
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 mb-3">
        <h3 className="text-sm font-black flex items-center gap-2 min-w-0">
          {Icon && <Icon className="size-4 text-primary shrink-0" />}
          <span className="truncate">{title}</span>
        </h3>
        {actions && <div className="min-w-0 max-w-full">{actions}</div>}
      </div>
    )}
    {children}
  </Card>
);

export const Button = ({ className, variant = "primary", ...p }) => (
  <button
    type="button"
    className={cn(
      "inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
      variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/90",
      variant === "outline" && "border border-border bg-card hover:bg-muted",
      variant === "ghost" && "hover:bg-muted text-muted-foreground hover:text-foreground",
      className,
    )}
    {...p}
  />
);

export const PageHeader = ({ icon: Icon, title, subtitle, fetching }) => (
  <div className="flex items-center gap-3">
    <span className="p-2.5 sm:p-3 rounded-2xl bg-primary/10 text-primary shrink-0">
      <Icon className="size-5 sm:size-6" />
    </span>
    <div className="min-w-0">
      <h1 className="text-lg sm:text-2xl font-black flex items-center gap-2">
        {title}
        {fetching && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </h1>
      {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
    </div>
  </div>
);

/** Stat tile: label, big value, optional sub-line */
export const Stat = ({ label, value, sub, icon: Icon, tone = "primary" }) => (
  <Card className="p-3 sm:p-4 flex items-start justify-between gap-2 sm:gap-3 min-w-0">
    <div className="min-w-0">
      <p className="text-[11px] sm:text-xs font-bold text-muted-foreground">{label}</p>
      <p
        className={cn(
          "text-base sm:text-xl font-black mt-1 break-words tabular-nums",
          tone === "primary" && "text-foreground",
          tone === "good" && "text-emerald-700",
          tone === "bad" && "text-red-600",
        )}
      >
        {value}
      </p>
      {sub && <p className="text-[11px] text-muted-foreground mt-1">{sub}</p>}
    </div>
    {Icon && (
      // the icon is decoration: hidden on phones to leave room for the number
      <span className="hidden sm:inline-flex p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
        <Icon className="size-5" />
      </span>
    )}
  </Card>
);

export const StatGrid = ({ children }) => (
  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3">{children}</div>
);

export const Loading = ({ text = "جاري تحميل الإحصائيات..." }) => (
  <Card className="p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
    <Loader2 className="size-4 animate-spin" /> {text}
  </Card>
);

export const ErrorBox = ({ error }) => (
  <Card className="p-4 flex items-center gap-2 text-xs text-red-600 border-red-200 bg-red-50">
    <AlertCircle className="size-4 shrink-0" />
    {error?.response?.data?.message || error?.message || "تعذر تحميل البيانات"}
  </Card>
);

export const Empty = ({ text = "لا توجد بيانات للفلاتر المحددة" }) => (
  <p className="text-xs text-muted-foreground text-center py-10">{text}</p>
);

/** phones: one horizontally-scrolling row; larger screens: wraps */
export const Tabs = ({ tabs, value, onChange }) => (
  <div className="flex gap-2 overflow-x-auto sm:flex-wrap -mx-1 px-1 pb-1 sm:pb-0">
    {tabs.map(([id, label, Icon]) => (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        className={cn(
          "shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors",
          value === id ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:text-foreground",
        )}
      >
        {Icon && <Icon className="size-4" />}
        {label}
      </button>
    ))}
  </div>
);

/** Centered dialog on desktop, bottom sheet on phones */
export function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 sm:p-4" onClick={onClose} dir="rtl">
      <div
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col bg-card rounded-t-3xl sm:rounded-3xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <h3 className="text-sm font-black">{title}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted cursor-pointer text-muted-foreground" aria-label="إغلاق">
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-border flex flex-wrap gap-2 justify-end">{footer}</div>}
      </div>
    </div>
  );
}
