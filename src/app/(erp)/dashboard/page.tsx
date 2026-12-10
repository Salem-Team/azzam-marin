import { DashboardHome } from "@/components/layout/dashboard-home";
import { PageFrame } from "@/components/layout/page-frame";

export default function Page() {
  /* Viewport-locked composition on lg+: fills shell <main> so the client
     reference stack (banner → KPIs → mid → bottom) stays on one screen. */
  return (
    <PageFrame className="am-dash-page">
      <DashboardHome />
    </PageFrame>
  );
}
