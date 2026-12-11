import { AgingReportView } from "@/components/reports/financial/aging-report-view";

/** Payables aging — Annex 01 §10.4 (TA-11-05). */
export default function Page() {
  return <AgingReportView kind="ap" />;
}
