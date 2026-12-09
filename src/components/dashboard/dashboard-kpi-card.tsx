"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChartColumnIncreasing,
  Package,
  Ship,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { Sparkline } from "@/components/dashboard/sparkline";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import {
  buildDashboardKpis,
  type DashboardKpiMetric,
} from "@/lib/dashboard-metrics";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatEgp, formatPercent } from "@/lib/format";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const ICONS = {
  liquidity: Wallet,
  trending: ChartColumnIncreasing,
  inventory: Package,
  profit: TrendingUp,
  shipments: Ship,
  shortages: AlertTriangle,
} as const;

/** Semantic token tones — avoid hardcoded light-only hex that breaks dark mode. */
const TONES = {
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  purple:
    "bg-[color-mix(in_srgb,var(--am-purple-600)_12%,var(--am-surface-raised))] text-[var(--am-purple-600)]",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  red: "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
} as const;

interface DashboardKpiCardProps {
  kpi: DashboardKpiMetric;
}

export function DashboardKpiCard({ kpi }: DashboardKpiCardProps) {
  const { locale, dir } = useLocale();
  const Icon = ICONS[kpi.icon];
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
    <Link
      href={kpi.href}
      title={basis}
      aria-label={`${td(locale, "dash.goTo")} ${label}`}
      dir={dir}
      className={cn(
        "group flex h-full min-h-[108px] min-w-0 flex-col justify-between rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-3",
        "shadow-[var(--am-shadow-card)] outline-none am-transition-colors",
        "hover:border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] hover:shadow-[var(--am-shadow-md)]",
        "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-surface-page)]",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-full am-transition-transform group-hover:scale-[1.04]",
            TONES[kpi.tone],
          )}
        >
          <Icon className="size-[16px] stroke-[1.75]" aria-hidden />
        </span>
        <p
          className="min-w-0 flex-1 text-start text-[11.5px] font-semibold leading-snug text-[var(--am-text-secondary)] [overflow-wrap:anywhere]"
          title={label}
          dir="auto"
        >
          {label}
        </p>
      </div>

      <p
        className={cn(
          "am-text-financial mt-2 text-start text-[17px] font-bold tracking-tight sm:text-[18px]",
          kpi.tone === "red"
            ? "text-[var(--am-danger-600)]"
            : kpi.tone === "orange"
              ? "text-[var(--am-warning-600)]"
              : kpi.tone === "green"
                ? "text-[var(--am-success-600)]"
                : "text-[var(--am-text-primary)]",
        )}
      >
        {valueLabel}
      </p>

      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {hasChange ? (
            <>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 text-[11.5px] font-semibold",
                  positive
                    ? "text-[var(--am-success-600)]"
                    : "text-[var(--am-danger-600)]",
                )}
              >
                <TrendIcon className="size-3.5 shrink-0" aria-hidden />
                {formatPercent(kpi.changePct ?? 0, locale)}
              </span>
              <span className="text-[11px] text-[var(--am-text-secondary)]">
                {td(locale, "kpi.vsLastPeriod")}
              </span>
            </>
          ) : hint ? (
            <span className="truncate text-[11px] font-medium text-[var(--am-text-secondary)]">
              {hint}
            </span>
          ) : (
            <span className="truncate text-[11px] text-[var(--am-text-secondary)]">
              {basis}
            </span>
          )}
        </div>
        {kpi.sparkline.length > 0 ? (
          <Sparkline
            values={kpi.sparkline}
            positive={positive}
            className="hidden shrink-0 min-[380px]:block"
          />
        ) : (
          /* Reserve sparkline slot so same-row KPI cards keep equal rhythm. */
          <span
            className="hidden h-[28px] w-[56px] shrink-0 min-[380px]:block"
            aria-hidden
          />
        )}
      </div>
    </Link>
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
    href: "/receipts-payments",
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
    href: "/reports/sales",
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
    href: "/items",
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
    href: "/reports/profit",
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
    href: "/import-shipments",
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
    href: "/spare-parts",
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
  const kpis = mounted ? buildDashboardKpis(period) : SSR_KPI_PLACEHOLDERS;
  return (
    <div
      /* Reference defines LTR visual order — do not mirror with page RTL. */
      dir="ltr"
      className="am-kpi-grid"
      data-count="6"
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
