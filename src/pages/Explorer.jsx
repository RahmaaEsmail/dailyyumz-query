import { Search } from "lucide-react";
import GroupPage from "@/pages/GroupPage";

/** Custom query: any filter × any dimension × any metric */
export default function Explorer() {
  return (
    <GroupPage
      dim="kitchen"
      selectable
      icon={Search}
      title="استعلام مخصص"
      subtitle="اختر الفلاتر وطريقة التجميع والمقياس لتكوين أي إحصائية تريدها"
    />
  );
}
