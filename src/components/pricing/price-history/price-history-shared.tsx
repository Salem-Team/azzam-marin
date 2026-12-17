"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  Layers,
  Minus,
  PencilLine,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";

import { formatSignedPct } from "@/components/supplier-prices/supplier-prices-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tph, type PriceHistoryHubKey } from "@/i18n/price-history-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { localeTag } from "@/lib/format";
import type { PriceChangeKind } from "@/lib/price-history-overview";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PriceHistoryEntry, PriceHistorySource } from "@/types/pricing";
import { numberFormat } from "@/lib/intl-cache";

export const PH_SOURCE_COLORS: Record<PriceHistorySource, string> = {
  price_list_manual: AM_CHART_PALETTE.primary,
  bulk_update: "var(--am-navy-800)",
  auto_reprice: AM_CHART_PALETTE.secondary,
};

export const PH_SOURCE_ICONS: Record<PriceHistorySource, typeof Bot> = {
  price_list_manual: PencilLine,
  bulk_update: Layers,
  auto_reprice: Bot,
};

/**
 * Sell-price direction is informational (not good / bad): increases use the
 * warning tone, decreases the primary blue.
 */
export const PH_KIND_COLORS: Record<PriceChangeKind, string> = {
  increase: AM_CHART_PALETTE.warning,
  decrease: AM_CHART_PALETTE.primary,
  new: AM_CHART_PALETTE.secondary,
  unchanged: AM_CHART_PALETTE.benchmark,
  removed: AM_CHART_PALETTE.muted,
};

export const PH_KIND_ICONS: Record<PriceChangeKind, typeof Bot> = {
  increase: ArrowUpRight,
  decrease: ArrowDownRight,
  new: Plus,
  unchanged: Minus,
  removed: Trash2,
};

export function phSourceLabel(locale: Locale, source: PriceHistorySource): string {
  return tph(locale, `ph.source.${source}` as PriceHistoryHubKey);
}

export function phKindLabel(locale: Locale, kind: PriceChangeKind): string {
  return tph(locale, `ph.kind.${kind}` as PriceHistoryHubKey);
}

export function phUserName(locale: Locale, e: Pick<PriceHistoryEntry, "userNameEn" | "userNameAr" | "userId">): string {
  return (locale === "ar" ? e.userNameAr || e.userNameEn : e.userNameEn || e.userNameAr) || e.userId || "—";
}

export function phSummary(locale: Locale, e: Pick<PriceHistoryEntry, "summaryEn" | "summaryAr">): string {
  return (locale === "ar" ? e.summaryAr || e.summaryEn : e.summaryEn || e.summaryAr) || "";
}

/** EGP per USD — always 2–4 decimals, Latin digits. */
export function formatFx(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return numberFormat(localeTag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
    numberingSystem: "latn",
  }).format(value);
}

/* ───────────── Badges ───────────── */

export function KindBadge({
  kind,
  pct,
  size = "sm",
  className,
}: {
  kind: PriceChangeKind;
  pct: number | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const { locale } = useLocale();
  const Icon = PH_KIND_ICONS[kind];
  const tone =
    kind === "increase"
      ? "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
      : kind === "decrease"
        ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
        : kind === "new"
          ? "bg-[color-mix(in_srgb,var(--am-chart-secondary)_14%,var(--am-surface-raised))] text-[var(--am-chart-secondary)]"
          : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]";
  const showPct = (kind === "increase" || kind === "decrease") && pct != null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full font-bold tabular-nums",
        size === "md" ? "px-2 py-0.5 text-[12px]" : "px-1.5 py-0.5 text-[11px]",
        tone,
        className,
      )}
      dir={showPct ? "ltr" : undefined}
    >
      <Icon className={size === "md" ? "size-3.5" : "size-3"} aria-hidden />
      {showPct ? formatSignedPct(pct, locale) : phKindLabel(locale, kind)}
    </span>
  );
}

export function PhSourceChip({
  source,
  className,
  iconOnly,
}: {
  source: PriceHistorySource;
  className?: string;
  iconOnly?: boolean;
}) {
  const { locale } = useLocale();
  const Icon = PH_SOURCE_ICONS[source];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)} title={iconOnly ? phSourceLabel(locale, source) : undefined}>
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white"
        style={{ background: PH_SOURCE_COLORS[source] }}
        aria-hidden
      >
        <Icon className="size-3.5" />
      </span>
      {iconOnly ? (
        <span className="sr-only">{phSourceLabel(locale, source)}</span>
      ) : (
        <span className="truncate font-semibold text-[var(--am-text-primary)]">{phSourceLabel(locale, source)}</span>
      )}
    </span>
  );
}

/** Old → new FX with a moved marker. */
export function FxPair({ entry, className }: { entry: Pick<PriceHistoryEntry, "previousFxEgpPerUsd" | "newFxEgpPerUsd">; className?: string }) {
  const { locale } = useLocale();
  const a = entry.previousFxEgpPerUsd;
  const b = entry.newFxEgpPerUsd;
  if (a == null && b == null) {
    return <span className={cn("text-[11px] text-[var(--am-text-muted)]", className)}>{tph(locale, "ph.fx.none")}</span>;
  }
  const moved = a != null && b != null && Math.abs(a - b) > 0.00005;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)} dir="ltr">
      <span className={moved ? "text-[var(--am-text-muted)]" : "text-[var(--am-text-secondary)]"}>{formatFx(a, locale)}</span>
      {moved ? (
        <>
          <span className="text-[var(--am-text-muted)]" aria-hidden>
            →
          </span>
          <span className="font-bold text-[var(--am-warning-600)]">{formatFx(b, locale)}</span>
        </>
      ) : null}
    </span>
  );
}

/* ───────────── Notes ───────────── */

export function PhHonestyNote({ className }: { className?: string }) {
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
        <span className="font-medium">{tph(locale, "ph.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tph(locale, "ph.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}
