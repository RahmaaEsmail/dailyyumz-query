import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { defaultRange } from "@/lib/format";

/**
 * Page filters live in the URL (?date_from=...&kitchen_id=...) so every filtered view
 * can be bookmarked or shared. `defaults` fills keys that are missing from the URL.
 */
export function useUrlFilters(defaults = {}, { withDates = true } = {}) {
  const [params, setParams] = useSearchParams();

  const base = useMemo(() => {
    const [from, to] = defaultRange();
    return withDates ? { date_from: from, date_to: to, ...defaults } : { ...defaults };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withDates, JSON.stringify(defaults)]);

  const filters = useMemo(() => {
    const out = { ...base };
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }, [params, base]);

  const setFilters = useCallback(
    (patch) => {
      const next = { ...filters, ...(typeof patch === "function" ? patch(filters) : patch) };
      const sp = new URLSearchParams();
      Object.entries(next).forEach(([k, v]) => {
        if (v !== "" && v !== null && v !== undefined && String(v) !== String(base[k] ?? "")) sp.set(k, v);
      });
      setParams(sp, { replace: true });
    },
    [filters, base, setParams],
  );

  const reset = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);

  return { filters, setFilters, reset };
}

export const useApi = (key, fn, params, options = {}) =>
  useQuery({
    queryKey: [key, params],
    queryFn: () => fn(params),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    ...options,
  });
