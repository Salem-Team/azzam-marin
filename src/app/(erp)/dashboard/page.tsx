import { DashboardHome } from "@/components/layout/dashboard-home";
import { PageFrame } from "@/components/layout/page-frame";

export default function Page() {
  /* Flow page: reference packs banner → KPIs → charts → bottom; never
     flex-shrink mid/bottom panels into empty whitespace. */
  return (
    <PageFrame className="am-page--flow pb-3 lg:pb-4">
      <DashboardHome />
    </PageFrame>
  );
}
