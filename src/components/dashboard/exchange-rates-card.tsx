"use client";

import { useMemo } from "react";
import { ArrowLeftRight, ChevronDown, ChevronUp } from "lucide-react";

import { CurrencyFlag } from "@/components/dashboard/currency-flag";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { EXCHANGE_RATES } from "@/config/mock-dashboard";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatPercent } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

/**
 * Dashboard FX strip matches the reference composition (USD / EUR / GBP).
 * Live USD rate overrides the demo USD row when available.
 */
export function ExchangeRatesCard() {
  const { locale } = useLocale();
  const liveRates = useExchangeRates();

  const rows = useMemo(() => {
    const sorted = [...liveRates].sort((a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate),
    );
    const liveUsd = sorted[0];
    return EXCHANGE_RATES.map((row) => {
      if (row.code === "USD" && liveUsd?.egpPerUsd) {
        const previous = sorted[1];
        const changePct =
          previous && previous.egpPerUsd > 0
            ? ((liveUsd.egpPerUsd - previous.egpPerUsd) / previous.egpPerUsd) *
              100
            : row.changePct;
        return { ...row, rate: liveUsd.egpPerUsd, changePct };
      }
      return row;
    });
  }, [liveRates]);

  return (
    <DashboardCard
      title={td(locale, "fx.title")}
      href="/exchange-rates"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "fx.title")}`}
      icon={<ArrowLeftRight className="size-3.5" aria-hidden />}
      iconClassName="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white"
      className="w-full min-w-0"
      bodyClassName="flex flex-col justify-center p-0"
      action={
        <ViewAllLink href="/exchange-rates" label={td(locale, "po.viewAll")} />
      }
    >
      <ul className="divide-y divide-[var(--am-border-default)]">
        {rows.map((row) => {
          const positive = row.changePct >= 0;
          const TrendIcon = positive ? ChevronUp : ChevronDown;
          return (
            <li
              key={row.code}
              className="flex items-center gap-3 px-3.5 py-3.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
            >
              <CurrencyFlag code={row.code} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold tracking-wide text-[var(--am-text-primary)]">
                  {row.code}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--am-text-secondary)]">
                  {td(locale, "fx.rate")}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5">
                <p className="text-[14px] font-bold tabular-nums text-[var(--am-text-primary)]">
                  <span dir="ltr">{row.rate.toFixed(2)}</span>
                  <span className="ms-1 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                    EGP
                  </span>
                </p>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 text-[11.5px] font-semibold tabular-nums",
                    positive
                      ? "text-[var(--am-success-600)]"
                      : "text-[var(--am-danger-600)]",
                  )}
                >
                  <TrendIcon className="size-3.5 shrink-0" aria-hidden />
                  {formatPercent(row.changePct, locale).replace(/^[+\-−]/, "")}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
