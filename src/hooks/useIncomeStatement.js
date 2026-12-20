import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getIncomeStatement } from "@/api/api";

/** params: { year, quarter } | { from, to }, plus manual: { key: amount } */
export const useIncomeStatement = (params, options = {}) =>
  useQuery({
    queryKey: ["income-statement", params],
    queryFn: () => getIncomeStatement(params),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    ...options,
  });
