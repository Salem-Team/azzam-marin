"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import {
  RefAlertIcon,
  RefBoxIcon,
  RefCartIcon,
  RefChartUpIcon,
  RefCoinsIcon,
  RefTruckIcon,
} from "@/components/icons/reference-dashboard-icons";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import {
  buildDashboardKpis,
  DASHBOARD_KPI_HREF,
  type DashboardKpiMetric,
} from "@/lib/dashboard-metrics";
import type { DateRangeValue } from "@/lib/date-range";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatEgp, formatPercent } from "@/lib/format";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

/** Reference mock flat/duotone KPI glyphs. */
const ICONS = {
  liquidity: RefCoinsIcon,
  trending: RefCartIcon,
  inventory: RefBoxIcon,
  profit: RefChartUpIcon,
  shipments: RefTruckIcon,
  shortages: RefAlertIcon,
} as const;

interface DashboardKpiCardProps {
  kpi: DashboardKpiMetric;
}

export function DashboardKpiCard({ kpi }: DashboardKpiCardProps) {
  const { locale } = useLocale();
  const label = td(locale, kpi.labelKey as DashboardKey);
  const hasChange = kpi.changePct != null;
  const positive = (kpi.changePct ?? 0) >= 0;
  const TrendIcon = positive ? ArrowUpRight : ArrowDownRight;
  const basis = locale === "ar" ? kpi.basisAr : kpi.basisEn;
  const hint = locale === "ar" ? kpi.hintAr : kpi.hintEn;

  const valueLabel =
    kpi.value == null
      ? td(locale, "kpi.unavailable")
      : kpi.valueKind === "count"
        ? formatCount(kpi.value, locale)
        : formatEgp(kpi.value, locale);

  return (
    <KpiTile
      icon={ICONS[kpi.icon]}
      tone={kpi.tone}
      label={label}
      value={valueLabel}
      href={kpi.href}
      title={basis}
      ariaLabel={`${td(locale, "dash.goTo")} ${label}`}
      footer={hasChange ? td(locale, "kpi.vsLastPeriod") : (hint ?? basis)}
      footerEnd={
        hasChange ? (
          <span
            dir="ltr"
            className={cn(
              "inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold tabular-nums",
              positive
                ? "text-[var(--am-success-600)]"
                : "text-[var(--am-danger-600)]",
            )}
          >
            <TrendIcon className="size-3.5 shrink-0 stroke-[2.5]" aria-hidden />
            {formatPercent(Math.abs(kpi.changePct ?? 0), locale).replace(/^[+\-−]/, "")}
          </span>
        ) : null
      }
    />
  );
}

const SSR_KPI_PLACEHOLDERS: DashboardKpiMetric[] = [
  {
    id: "liquidity",
    labelKey: "kpi.liquidity",
    value: 0,
    valueKind: "money",
    changePct: null,
    sparkline: [],
    icon: "liquidity",
    tone: "green",
    href: DASHBOARD_KPI_HREF.liquidity,
    basisEn: "",
    basisAr: "",
  },
  {
    id: "total-sales",
    labelKey: "kpi.totalSales",
    value: 0,
    valueKind: "money",
    changePct: null,
    sparkline: [],
    icon: "trending",
    tone: "blue",
    href: DASHBOARD_KPI_HREF["total-sales"],
    basisEn: "",
    basisAr: "",
  },
  {
    id: "inventory-value",
    labelKey: "kpi.inventoryValue",
    value: 0,
    valueKind: "money",
    changePct: null,
    sparkline: [],
    icon: "inventory",
    tone: "purple",
    href: DASHBOARD_KPI_HREF["inventory-value"],
    basisEn: "",
    basisAr: "",
  },
  {
    id: "gross-profit",
    labelKey: "kpi.grossProfit",
    value: 0,
    valueKind: "money",
    changePct: null,
    sparkline: [],
    icon: "profit",
    tone: "green",
    href: DASHBOARD_KPI_HREF["gross-profit"],
    basisEn: "",
    basisAr: "",
  },
  {
    id: "shipments",
    labelKey: "kpi.upcomingShipments",
    value: 0,
    valueKind: "count",
    changePct: null,
    sparkline: [],
    icon: "shipments",
    tone: "orange",
    href: DASHBOARD_KPI_HREF.shipments,
    basisEn: "",
    basisAr: "",
  },
  {
    id: "shortages",
    labelKey: "kpi.stockShortages",
    value: 0,
    valueKind: "count",
    changePct: null,
    sparkline: [],
    icon: "shortages",
    tone: "red",
    href: DASHBOARD_KPI_HREF.shortages,
    basisEn: "",
    basisAr: "",
  },
];

export function DashboardKpiRow({
  period,
}: {
  period?: DateRangeValue;
}) {
  // Gate store-backed KPIs until after mount so SSR HTML matches the first
  // client paint (localStorage session data ≠ empty SSR snapshot).
  const mounted = useClientMounted();
  // Subscribe so KPI values refresh when finance/sales/stock hydrate or mutate.
  useBankAccounts();
  useCashboxes();
  useSalesInvoices();
  useExchangeRates();
  useImportShipments();
  useWarehouseStock();
  const kpis = mounted ? buildDashboardKpis(period) : SSR_KPI_PLACEHOLDERS;
  return (
    <div
      /* Reference defines LTR visual order — do not mirror with page RTL. */
      dir="ltr"
      className="am-kpi-grid"
      data-count="6"
      data-compact="true"
      role="list"
      aria-label="KPIs"
    >
      {kpis.map((kpi) => (
        <div key={kpi.id} role="listitem" className="min-h-0 min-w-0 h-full">
          <DashboardKpiCard kpi={kpi} />
        </div>
      ))}
    </div>
  );
}
