"use client";

import { useMemo } from "react";
import { ArrowLeftRight, ChevronDown, ChevronUp } from "lucide-react";

import { CurrencyFlag } from "@/components/dashboard/currency-flag";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import {
  getLatestExchangeRate,
  useExchangeRates,
} from "@/lib/exchange-rates-store";
import { formatIsoDate, formatPercent } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

/**
 * Dashboard FX card — approved USD/EGP from exchange-rates store only.
 * Annex pricing is USD↔EGP; no illustrative EUR/GBP rates as live data.
 */
export function ExchangeRatesCard() {
  const { locale } = useLocale();
  const liveRates = useExchangeRates();

  const usdRow = useMemo(() => {
    void liveRates;
    const sorted = [...liveRates].sort((a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate),
    );
    const liveUsd = sorted[0] ?? getLatestExchangeRate();
    if (!liveUsd) return null;
    const previous = sorted[1];
    const changePct =
      previous && previous.egpPerUsd > 0
        ? ((liveUsd.egpPerUsd - previous.egpPerUsd) / previous.egpPerUsd) * 100
        : 0;
    return {
      rate: liveUsd.egpPerUsd,
      changePct,
      effectiveDate: liveUsd.effectiveDate,
    };
  }, [liveRates]);

  return (
    <DashboardCard
      title={td(locale, "fx.title")}
      href="/exchange-rates"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "fx.title")}`}
      icon={<ArrowLeftRight className="size-3.5" aria-hidden />}
      headerTone="navy"
      className="w-full min-w-0"
      bodyClassName="flex flex-col justify-center p-0"
      action={
        <ViewAllLink
          href="/exchange-rates"
          label={td(locale, "po.viewAll")}
          tone="onNavy"
        />
      }
    >
      {!usdRow ? (
        <p className="px-3.5 py-4 text-[12.5px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "لا سعر صرف معتمد بعد."
            : "No approved USD rate yet."}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          <li className="flex items-center gap-3 px-3.5 py-3.5 am-transition-colors hover:bg-[var(--am-surface-page)]">
            <CurrencyFlag code="USD" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold tracking-wide text-[var(--am-text-primary)]">
                USD
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--am-text-secondary)]">
                {td(locale, "fx.rate")}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5">
              <p className="text-[14px] font-bold tabular-nums text-[var(--am-text-primary)]">
                <span dir="ltr">{usdRow.rate.toFixed(2)}</span>
                <span className="ms-1 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                  EGP
                </span>
              </p>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 text-[11.5px] font-semibold tabular-nums",
                  usdRow.changePct >= 0
                    ? "text-[var(--am-success-600)]"
                    : "text-[var(--am-danger-600)]",
                )}
              >
                {usdRow.changePct >= 0 ? (
                  <ChevronUp className="size-3.5 shrink-0" aria-hidden />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0" aria-hidden />
                )}
                {formatPercent(usdRow.changePct, locale).replace(/^[+\-−]/, "")}
              </span>
            </div>
          </li>
          <li className="px-3.5 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
            <span>
              {locale === "ar" ? "آخر تحديث" : "Last update"}
              {": "}
            </span>
            <span dir="ltr">{formatIsoDate(usdRow.effectiveDate, locale)}</span>
            <span className="mx-1 text-[var(--am-border-strong)]">·</span>
            <span>
              {locale === "ar"
                ? "دولار/جنيه فقط (الملحق §27–28)"
                : "USD/EGP only (annex §27–28)"}
            </span>
          </li>
        </ul>
      )}
    </DashboardCard>
  );
}
