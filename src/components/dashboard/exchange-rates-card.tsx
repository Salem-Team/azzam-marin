"use client";

import { useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, Clock, RefreshCw } from "lucide-react";

import { CurrencyFlag } from "@/components/dashboard/currency-flag";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import {
  getLatestExchangeRate,
  useExchangeRates,
} from "@/lib/exchange-rates-store";
import { formatDateTime, formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

/**
 * Dashboard FX card — approved USD/EGP from exchange-rates store only.
 * Annex pricing is USD↔EGP; no illustrative EUR/GBP rates as live data.
 */
export function ExchangeRatesCard() {
  const { locale } = useLocale();
  const liveRates = useExchangeRates();

  /** Latest approved USD/EGP rows (newest first), each with its delta vs the prior rate. */
  const rows = useMemo(() => {
    const sorted = [...liveRates].sort((a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate),
    );
    if (sorted.length === 0) {
      const fallback = getLatestExchangeRate();
      if (fallback) sorted.push(fallback);
    }
    return sorted.slice(0, 3).map((rate, i) => {
      const previous = sorted[i + 1];
      return {
        id: rate.id,
        rate: rate.egpPerUsd,
        delta: previous ? rate.egpPerUsd - previous.egpPerUsd : 0,
        effectiveDate: rate.effectiveDate,
        createdAt: rate.createdAt,
      };
    });
  }, [liveRates]);
  const latest = rows[0];

  return (
    <DashboardCard
      title={td(locale, "fx.title")}
      href="/exchange-rates"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "fx.title")}`}
      icon={<RefreshCw className="size-3.5" aria-hidden />}
      headerTone="plain"
      className="w-full min-w-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={
        <ViewAllLink
          href="/exchange-rates"
          label={td(locale, "po.viewAll")}
          tone="pill"
        />
      }
    >
      {!latest ? (
        <p className="px-3.5 py-4 text-[12.5px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "لا سعر صرف معتمد بعد."
            : "No approved USD rate yet."}
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-2 p-2.5">
          <ul className="flex flex-col divide-y divide-[var(--am-border-default)]">
            {rows.map((row, i) => (
              <li
                key={row.id}
                className="flex items-center gap-2.5 px-1 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
              >
                <CurrencyFlag code="USD" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                    {i === 0
                      ? locale === "ar"
                        ? "الدولار الأمريكي"
                        : "US Dollar"
                      : formatIsoDate(row.effectiveDate, locale)}
                  </p>
                </div>
                <p className="shrink-0 text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">
                  <span dir="ltr">
                    {row.rate.toFixed(2)}{" "}
                    <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                      EGP
                    </span>
                  </span>
                </p>
                <span
                  dir="ltr"
                  className={cn(
                    "inline-flex w-14 shrink-0 items-center justify-end gap-0.5 text-[11.5px] font-bold tabular-nums",
                    row.delta >= 0
                      ? "text-[var(--am-success-600)]"
                      : "text-[var(--am-danger-600)]",
                  )}
                >
                  {row.delta >= 0 ? (
                    <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
                  ) : (
                    <ArrowDownRight className="size-3.5 shrink-0" aria-hidden />
                  )}
                  {Math.abs(row.delta).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-1.5 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-2 text-[11px] font-medium text-[var(--am-text-secondary)]">
            <Clock className="size-3.5 shrink-0" aria-hidden />
            <span>
              {locale === "ar" ? "آخر تحديث" : "Last update"}
              {": "}
            </span>
            {/* Locale direction keeps the Arabic day before the month (bidi). */}
            <span dir={locale === "ar" ? "rtl" : "ltr"} className="tabular-nums">
              {formatDateTime(latest.createdAt, locale)}
            </span>
          </p>
        </div>
      )}
    </DashboardCard>
  );
}
