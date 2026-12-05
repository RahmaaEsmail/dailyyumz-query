import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, BarChart3, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { login } from "@/api/api";

const input =
  "w-full h-11 ps-10 pe-4 rounded-xl bg-muted/40 border border-border/60 text-xs focus:bg-background focus:border-primary focus:outline-none";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "تعذر تسجيل الدخول");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center bg-background p-6">
      <form onSubmit={submit} className="w-full max-w-[420px] bg-card border border-border/50 rounded-3xl p-7 shadow-xl shadow-black/5 space-y-5">
        <div className="flex items-center gap-3">
          <span className="p-3 rounded-2xl bg-primary text-primary-foreground">
            <BarChart3 className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-black">Query Dashboard</h1>
            <p className="text-xs text-muted-foreground">إحصائيات Daily Yumz — سجّل الدخول بحساب الإدارة</p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs">
            <AlertCircle className="size-4 shrink-0" /> {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-muted-foreground">البريد الإلكتروني</label>
          <div className="relative">
            <Mail className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-muted-foreground">كلمة المرور</label>
          <div className="relative">
            <Lock className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input type={show ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <button type="button" onClick={() => setShow(!show)} className="absolute end-3.5 top-1/2 -translate-y-1/2 text-muted-foreground cursor-pointer">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-sm font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading && <Loader2 className="size-4 animate-spin" />} دخول
        </button>
      </form>
    </div>
  );
}
