"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import {
  RefAlertIcon,
  RefBoxIcon,
  RefCartIcon,
  RefChartUpIcon,
  RefCoinsIcon,
  RefTruckIcon,
} from "@/components/icons/reference-dashboard-icons";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import {
  buildDashboardKpis,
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

/** Soft pastel wells matching the client mock tones. */
const TONES = {
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_18%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  purple:
    "bg-[color-mix(in_srgb,var(--am-purple-600)_16%,var(--am-surface-raised))] text-[var(--am-purple-600)]",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_18%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  red: "bg-[color-mix(in_srgb,var(--am-danger-600)_16%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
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

  const valueTone =
    kpi.tone === "red"
      ? "text-[var(--am-danger-600)]"
      : kpi.tone === "orange"
        ? "text-[var(--am-warning-600)]"
        : kpi.tone === "green"
          ? "text-[var(--am-success-600)]"
          : kpi.tone === "blue"
            ? "text-[var(--am-blue-700)]"
            : "text-[var(--am-text-primary)]";

  return (
    <Link
      href={kpi.href}
      title={basis}
      aria-label={`${td(locale, "dash.goTo")} ${label}`}
      dir={dir}
      className={cn(
        /* Reference KPI: icon well at the start edge, title + value beside it, footer row below. */
        "@container/kpi group flex h-full min-h-[92px] min-w-0 flex-col justify-between gap-1.5 rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-3 py-2.5 @max-[170px]/kpi:px-2.5",
        "shadow-[0_2px_10px_rgba(8,60,130,0.08)] outline-none am-transition-colors lg:px-3.5",
        "hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] hover:shadow-[var(--am-shadow-md)]",
        "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-surface-page)]",
      )}
    >
      {/*
        Wide card: icon spans title + value (reference layout).
        Narrow card (<170px content, e.g. 1024–1440 desktops): value drops to
        its own full-width row and scales with the card so it never truncates.
      */}
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 @max-[170px]/kpi:gap-x-1.5">
        <span
          className={cn(
            "row-span-2 inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] am-transition-transform group-hover:scale-[1.04] xl:size-11",
            "@max-[170px]/kpi:row-span-1 @max-[170px]/kpi:size-7 @max-[170px]/kpi:rounded-[8px]",
            TONES[kpi.tone],
          )}
        >
          <Icon
            className="size-[20px] xl:size-[22px] @max-[170px]/kpi:size-[15px]"
            aria-hidden
          />
        </span>
        <p
          /* Full title, never ellipsized: wraps (balanced) when the card is narrow. */
          className="min-w-0 self-end text-balance break-words text-start text-[12px] font-bold leading-snug text-[var(--am-text-primary)] xl:text-[12.5px] @max-[170px]/kpi:self-center @max-[170px]/kpi:text-[11.5px]"
          dir="auto"
        >
          {label}
        </p>
        <p
          className={cn(
            "am-text-financial self-start truncate text-start text-[17px] font-extrabold leading-none tracking-tight xl:text-[19px]",
            "@max-[170px]/kpi:col-span-2 @max-[170px]/kpi:mt-0.5 @max-[170px]/kpi:text-[clamp(12px,11.5cqw,18px)]",
            valueTone,
          )}
          title={valueLabel}
        >
          <span dir="ltr">{valueLabel}</span>
        </p>
      </div>

      <div className="flex min-h-[14px] min-w-0 items-end justify-between gap-1.5">
        <span
          /* Full footer text, wraps instead of ellipsis on narrow cards. */
          className="min-w-0 flex-1 text-balance break-words text-start text-[10.5px] font-medium leading-tight text-[var(--am-text-secondary)] xl:text-[11px] @max-[170px]/kpi:text-[10px]"
          dir="auto"
        >
          {hasChange ? td(locale, "kpi.vsLastPeriod") : (hint ?? basis)}
        </span>
        {hasChange ? (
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
        ) : null}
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
