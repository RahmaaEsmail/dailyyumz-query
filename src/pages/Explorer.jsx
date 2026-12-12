import { Search } from "lucide-react";
import AnalyticsPage from "@/components/AnalyticsPage";

/** استعلام مخصص: أي فلتر × أي تجميع × أي مقياس (analytics.php / explore) */
export default function Explorer() {
  return (
    <AnalyticsPage
      explorer
      icon={Search}
      title="استعلام مخصص"
      subtitle="اختر الفلاتر وطريقة التجميع والمقياس لتكوين أي إحصائية تريدها"
    />
  );
}
