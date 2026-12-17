import { AgingReportView } from "@/components/reports/financial/aging-report-view";

/** Receivables aging — Annex 01 §10.3 (TA-11-05). */
export default function Page() {
  return <AgingReportView kind="ar" />;
}
