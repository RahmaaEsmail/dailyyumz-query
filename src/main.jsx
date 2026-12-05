import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { config } from "@/api/api";
import { ROUTES } from "@/routes";
import Layout from "@/layout/Layout";
import Login from "@/pages/Login";
import { Loading } from "@/components/ui";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

const hasToken = () => Boolean(localStorage.getItem(config.TOKEN_KEY));
const Protected = () => (hasToken() ? <Layout /> : <Navigate to="/login" replace />);
const Public = () => (hasToken() ? <Navigate to="/" replace /> : <Login />);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<div className="p-6"><Loading text="جاري التحميل..." /></div>}>
          <Routes>
            <Route path="/login" element={<Public />} />
            <Route element={<Protected />}>
              {ROUTES.map((r) => (
                <Route key={r.path} path={r.path} element={r.element} />
              ))}
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
