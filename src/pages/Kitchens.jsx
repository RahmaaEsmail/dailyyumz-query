import { Suspense, lazy } from "react";
import { ChefHat } from "lucide-react";
import AnalyticsPage from "@/components/AnalyticsPage";
import { Loading } from "@/components/ui";

const QueryReport = lazy(() => import("@/pages/Queries").then((m) => ({ default: m.QueryReport })));

export default function Kitchens() {
  return (
    <AnalyticsPage page="kitchens" icon={ChefHat} title="إحصائيات المطابخ" subtitle="إنتاج وتكلفة وجودة كل مطبخ">
      <Suspense fallback={<Loading />}>
        <QueryReport fixedQuery="kitchens" />
      </Suspense>
    </AnalyticsPage>
  );
}
