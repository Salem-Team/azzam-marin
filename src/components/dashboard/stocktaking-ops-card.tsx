"use client";

import { ClipboardCheck } from "lucide-react";
import { useMemo } from "react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { td } from "@/i18n/dashboard";
import { tst } from "@/i18n/stocktaking";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildStocktakingKpisForPeriod,
  inventoryStocktakingReportHref,
  stocktakingDirectoryHref,
} from "@/lib/stocktaking-reports";
import { useStocktakingSessions } from "@/lib/stocktaking-store";
import { useLocale } from "@/providers/locale-provider";

export function StocktakingOpsCard({
  period,
}: {
  period?: DateRangeValue;
}) {
  const { locale } = useLocale();
  const sessions = useStocktakingSessions();
  const kpis = useMemo(
    () => buildStocktakingKpisForPeriod(sessions, period),
    [sessions, period],
  );

  const lastLabel = kpis.lastStocktakingAt
    ? formatDateTime(kpis.lastStocktakingAt, locale)
    : "—";

  const items = [
    {
      id: "active",
      label: tst(locale, "stk.dash.active"),
      value: formatCount(kpis.activeSessions, locale),
      href: stocktakingDirectoryHref(),
      tone: "blue" as const,
    },
    {
      id: "in-progress",
      label: tst(locale, "stk.dash.inProgress"),
      value: formatCount(kpis.inProgressSessions, locale),
      href: stocktakingDirectoryHref({ status: "in_progress" }),
      tone: "blue" as const,
    },
    {
      id: "review",
      label: tst(locale, "stk.dash.underReview"),
      value: formatCount(kpis.underReview, locale),
      href: stocktakingDirectoryHref({ status: "submitted" }),
      tone: "amber" as const,
    },
    {
      id: "completed",
      label: tst(locale, "stk.dash.completed"),
      value: formatCount(kpis.completedSessions, locale),
      href: stocktakingDirectoryHref({ status: "applied" }),
      tone: "green" as const,
    },
    {
      id: "unresolved-sessions",
      label: tst(locale, "stk.dash.unresolvedSessions"),
      value: formatCount(kpis.unresolvedVarianceSessions, locale),
      href: stocktakingDirectoryHref({ variance: "unresolved" }),
      tone: "red" as const,
    },
    {
      id: "counted",
      label: tst(locale, "stk.dash.countedItems"),
      value: formatCount(kpis.totalItemsCounted, locale),
      href: inventoryStocktakingReportHref({ view: "summary" }),
      tone: "navy" as const,
    },
    {
      id: "positive",
      label: tst(locale, "stk.dash.positiveVariance"),
      value: formatCount(kpis.positiveVarianceItems, locale),
      href: inventoryStocktakingReportHref({
        view: "variance",
        variance: "positive",
      }),
      tone: "green" as const,
    },
    {
      id: "negative",
      label: tst(locale, "stk.dash.negativeVariance"),
      value: formatCount(kpis.negativeVarianceItems, locale),
      href: inventoryStocktakingReportHref({
        view: "variance",
        variance: "negative",
      }),
      tone: "red" as const,
    },
    {
      id: "posted",
      label: tst(locale, "stk.dash.postedAdjustments"),
      value: formatCount(kpis.postedAdjustments, locale),
      href: inventoryStocktakingReportHref({
        view: "adjustments",
        posting: "applied",
      }),
      tone: "navy" as const,
    },
    {
      id: "last",
      label: tst(locale, "stk.dash.lastDate"),
      value: lastLabel,
      href: inventoryStocktakingReportHref({ view: "warehouse" }),
      tone: "navy" as const,
    },
  ];

  return (
    <DashboardCard
      title={tst(locale, "stk.dash.title")}
      href="/stocktaking"
      hrefLabel={`${td(locale, "dash.goTo")} ${tst(locale, "stk.dash.title")}`}
      icon={<ClipboardCheck className="size-3.5" aria-hidden />}
      action={
        <ViewAllLink
          href="/reports/inventory?tab=stocktaking"
          label={tst(locale, "stk.dash.viewReports")}
        />
      }
      bodyClassName="flex flex-1 flex-col gap-3 p-3"
      className="min-h-0"
    >
      <OpsKpiStrip items={items} columns={5} />
    </DashboardCard>
  );
}
