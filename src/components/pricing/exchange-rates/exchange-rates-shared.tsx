"use client";

import { ArrowDownRight, ArrowUpRight, CalendarClock, CircleDot, Lock, Minus, ShieldAlert } from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfx, type ExchangeRatesHubKey } from "@/i18n/exchange-rates-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import type { RateLockReason, RateMovement, RateStatus } from "@/lib/exchange-rates-overview";
import { localeTag } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { Locale } from "@/types/i18n";
import type { PriceHistorySource } from "@/types/pricing";
import { numberFormat } from "@/lib/intl-cache";

/** EGP per USD up = pound weaker = costs rise (red); down = green. */
export const RATE_MOVEMENT_COLORS: Record<RateMovement, string> = {
  up: AM_CHART_PALETTE.negative,
  down: AM_CHART_PALETTE.positive,
  flat: AM_CHART_PALETTE.primary,
  first: AM_CHART_PALETTE.benchmark,
};

export const RATE_MOVEMENT_ICONS: Record<RateMovement, typeof Minus> = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  flat: Minus,
  first: CircleDot,
};

export const RATE_STATUS_COLORS: Record<RateStatus, string> = {
  current: "var(--am-success-600)",
  scheduled: "var(--am-blue-700)",
  superseded: "var(--am-text-muted)",
};

export function statusLabel(locale: Locale, status: RateStatus): string {
  return tfx(locale, `fx.status.${status}` as ExchangeRatesHubKey);
}

export function movementLabel(locale: Locale, movement: RateMovement): string {
  return tfx(locale, `fx.move.${movement}` as ExchangeRatesHubKey);
}

export function rateSourceLabel(locale: Locale, source: ExchangeRateRecord["source"]): string {
  return tfx(locale, `fx.source.${source}` as ExchangeRatesHubKey);
}

export function historySourceLabel(locale: Locale, source: PriceHistorySource): string {
  return tfx(locale, `fx.run.${source}` as ExchangeRatesHubKey);
}

export function lockReasonLabel(locale: Locale, reason: RateLockReason): string {
  return tfx(locale, `fx.lock.${reason}` as ExchangeRatesHubKey);
}

export function personName(locale: Locale, en?: string | null, ar?: string | null): string {
  return (locale === "ar" ? ar || en : en || ar) || "—";
}

/** EGP per USD — 2 to 4 decimals, Latin digits. */
export function formatRate(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return numberFormat(localeTag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
    numberingSystem: "latn",
  }).format(value);
}

export function formatSignedRate(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return numberFormat(localeTag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
    numberingSystem: "latn",
    signDisplay: "exceptZero",
  }).format(value);
}

export function formatSignedPct(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const formatted = numberFormat(localeTag(locale), {
    maximumFractionDigits: 2,
    minimumFractionDigits: Math.abs(value) < 10 ? 2 : 1,
    numberingSystem: "latn",
    signDisplay: "exceptZero",
  }).format(value);
  return `${formatted}%`;
}

export function formatMoney2(value: number | null | undefined, currency: "USD" | "EGP", locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const formatted = numberFormat(localeTag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    numberingSystem: "latn",
  }).format(value);
  return `${currency} ${formatted}`;
}

/* ───────────── Badges ───────────── */

export function RateChangeBadge({
  pct,
  movement,
  className,
  size = "sm",
}: {
  pct: number | null;
  movement: RateMovement;
  className?: string;
  size?: "sm" | "md";
}) {
  const { locale } = useLocale();
  const Icon = RATE_MOVEMENT_ICONS[movement];
  const tone =
    movement === "up"
      ? "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
      : movement === "down"
        ? "bg-[color-mix(in_srgb,var(--am-success-600)_13%,var(--am-surface-raised))] text-[var(--am-success-600)]"
        : movement === "flat"
          ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
          : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full font-bold tabular-nums",
        size === "md" ? "px-2 py-0.5 text-[12px]" : "px-1.5 py-0.5 text-[11px]",
        tone,
        className,
      )}
      dir="ltr"
    >
      <Icon className={size === "md" ? "size-3.5" : "size-3"} aria-hidden />
      {movement === "first" ? movementLabel(locale, "first") : formatSignedPct(pct, locale)}
    </span>
  );
}

export function RateStatusPill({ status, className }: { status: RateStatus; className?: string }) {
  const { locale } = useLocale();
  const tone =
    status === "current"
      ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
      : status === "scheduled"
        ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
        : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]";
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold", tone, className)}>
      {status === "scheduled" ? (
        <CalendarClock className="size-3" aria-hidden />
      ) : (
        <span className="size-1.5 rounded-full" style={{ background: RATE_STATUS_COLORS[status] }} aria-hidden />
      )}
      {statusLabel(locale, status)}
    </span>
  );
}

export function LockChip({ reason, className }: { reason: RateLockReason; className?: string }) {
  const { locale } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--am-surface-page)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--am-text-secondary)]",
        className,
      )}
      title={lockReasonLabel(locale, reason)}
    >
      <Lock className="size-3" aria-hidden />
      {tfx(locale, "fx.locked")}
    </span>
  );
}

/** Pair line "EGP 48.50 / USD" with the unit spelled once. */
export function RateValue({ value, className, unitClassName }: { value: number; className?: string; unitClassName?: string }) {
  const { locale } = useLocale();
  return (
    <span className={cn("inline-flex items-baseline gap-1 tabular-nums", className)} dir="ltr">
      <span>{formatRate(value, locale)}</span>
      <span className={cn("text-[0.72em] font-semibold text-[var(--am-text-muted)]", unitClassName)}>EGP/USD</span>
    </span>
  );
}

/* ───────────── Notes ───────────── */

export function FxHonestyNote({ className }: { className?: string }) {
  const { locale } = useLocale();
  const actor = currentActivityActor();
  return (
    <div
      role="note"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12px] text-[var(--am-text-primary)]",
        className,
      )}
    >
      <span className="flex min-w-[min(100%,20rem)] flex-1 items-start gap-2">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
        <span className="font-medium">{tfx(locale, "fx.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tfx(locale, "fx.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}
