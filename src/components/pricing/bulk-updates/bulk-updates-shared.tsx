"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CircleHelp,
  Factory,
  ListChecks,
  Minus,
  ShieldAlert,
  Shapes,
  Tags,
} from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { tbx, type BulkPriceUpdatesHubKey } from "@/i18n/bulk-price-updates-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import type {
  BulkDirection,
  BulkExcludeReason,
  BulkJobActor,
  BulkJobScope,
  BulkPriceUpdateJobRecord,
  BulkRounding,
  BulkScopeKind,
} from "@/lib/bulk-price-updates-overview";
import { cn } from "@/lib/cn";
import { localeTag } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { BulkPriceUpdateStatus, PricingCurrency } from "@/types/pricing";
import { numberFormat } from "@/lib/intl-cache";

export {
  EmptyState,
  formatSignedPct,
  formatUnitPrice,
  partyName,
  resolveItem,
  SegmentedTabs,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/supplier-prices/supplier-prices-shared";

/* ─────────────────────────── Colors & icons ─────────────────────────── */

export const STATUS_COLORS: Record<BulkPriceUpdateStatus, string> = {
  preview: AM_CHART_PALETTE.warning,
  applied: AM_CHART_PALETTE.positive,
  cancelled: AM_CHART_PALETTE.benchmark,
};

/** Selling prices: raise = brand blue, lower = warning orange (neither is "bad"). */
export const DIRECTION_COLORS: Record<BulkDirection, string> = {
  raise: AM_CHART_PALETTE.primary,
  lower: AM_CHART_PALETTE.warning,
};

export const SCOPE_COLORS: Record<BulkScopeKind, string> = {
  all: "var(--am-navy-800)",
  category: AM_CHART_PALETTE.primary,
  brand: AM_CHART_PALETTE.secondary,
  item_type: AM_CHART_PALETTE.positive,
  items: AM_CHART_PALETTE.warning,
  unrecorded: AM_CHART_PALETTE.benchmark,
};

export const SCOPE_ICONS: Record<BulkScopeKind, typeof Tags> = {
  all: ListChecks,
  category: Tags,
  brand: Factory,
  item_type: Shapes,
  items: Boxes,
  unrecorded: CircleHelp,
};

export const REASON_COLORS: Record<BulkExcludeReason, string> = {
  manual: AM_CHART_PALETTE.warning,
  flagged: "var(--am-navy-800)",
  inactive: AM_CHART_PALETTE.muted,
  currency: AM_CHART_PALETTE.secondary,
  unchanged: AM_CHART_PALETTE.benchmark,
  unknown_item: AM_CHART_PALETTE.negative,
};

/* ─────────────────────────── Labels ─────────────────────────── */

export function statusLabel(locale: Locale, status: BulkPriceUpdateStatus): string {
  return tbx(locale, `bpx.status.${status}` as BulkPriceUpdatesHubKey);
}

export function scopeKindLabel(locale: Locale, kind: BulkScopeKind): string {
  return tbx(locale, `bpx.scope.${kind}` as BulkPriceUpdatesHubKey);
}

export function reasonLabel(locale: Locale, reason: BulkExcludeReason): string {
  return tbx(locale, `bpx.reason.${reason}` as BulkPriceUpdatesHubKey);
}

export function roundingLabel(locale: Locale, rounding: BulkRounding): string {
  return tbx(locale, `bpx.rounding.${rounding}` as BulkPriceUpdatesHubKey);
}

export function categoryLabel(locale: Locale, id: string): string {
  return tc(locale, `items.category.${id}` as CatalogKey);
}

export function itemTypeLabel(locale: Locale, id: string): string {
  return tc(locale, `items.type.${id}` as CatalogKey);
}

/** Scope values in words, e.g. "Electrical, Hardware" or "12 selected items". */
export function scopeValues(locale: Locale, scope: BulkJobScope): string {
  const sep = locale === "ar" ? "، " : ", ";
  switch (scope.kind) {
    case "category":
      return scope.categories.map((c) => categoryLabel(locale, c)).join(sep);
    case "brand":
      return scope.brands.join(sep);
    case "item_type":
      return scope.itemTypes.map((t) => itemTypeLabel(locale, t)).join(sep);
    case "items":
      return tbx(locale, "bpx.scope.selectedCount", { n: scope.itemIds.length });
    default:
      return "";
  }
}

export function scopeText(locale: Locale, scope: BulkJobScope): string {
  const values = scopeValues(locale, scope);
  if (scope.kind === "items") return values;
  return values ? `${scopeKindLabel(locale, scope.kind)}: ${values}` : scopeKindLabel(locale, scope.kind);
}

function formatNumber(value: number, locale: Locale, digits = 2): string {
  return numberFormat(localeTag(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    numberingSystem: "latn",
  }).format(value);
}

/** Signed money, e.g. "+USD 12.50" / "−EGP 4.00". */
export function formatSignedMoney(value: number, currency: PricingCurrency, locale: Locale): string {
  if (!Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${currency} ${formatNumber(Math.abs(value), locale)}`;
}

/** Job change in words: "+5%" or "−2.50 USD". */
export function changeText(
  locale: Locale,
  job: Pick<BulkPriceUpdateJobRecord, "mode" | "direction" | "magnitude" | "currencyFilter" | "currency">,
): string {
  const sign = job.direction === "lower" ? "−" : "+";
  if (job.mode === "percent") {
    return `${sign}${numberFormat(localeTag(locale), { maximumFractionDigits: 2, numberingSystem: "latn" }).format(job.magnitude)}%`;
  }
  const cur = job.currencyFilter === "all" ? job.currency : job.currencyFilter;
  return `${sign}${cur} ${formatNumber(job.magnitude, locale)}`;
}

export function actorName(locale: Locale, actor: BulkJobActor | null): string {
  return actor ? activityActorDisplayName(locale, actor) : tbx(locale, "bpx.d.unknownActor");
}

/* ─────────────────────────── Badges ─────────────────────────── */

export function StatusPill({ status, className }: { status: BulkPriceUpdateStatus; className?: string }) {
  const { locale } = useLocale();
  const tone =
    status === "applied"
      ? "bg-[color-mix(in_srgb,var(--am-success-600)_13%,var(--am-surface-raised))] text-[var(--am-success-600)]"
      : status === "preview"
        ? "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
        : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]";
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold", tone, className)}>
      <span className="size-1.5 rounded-full" style={{ background: STATUS_COLORS[status] }} aria-hidden />
      {statusLabel(locale, status)}
    </span>
  );
}

/** Signed % change chip — blue for increases, orange for decreases. */
export function PctBadge({ pct, className, size = "sm" }: { pct: number | null; className?: string; size?: "sm" | "md" }) {
  const { locale } = useLocale();
  const dir = pct == null || Math.abs(pct) < 0.005 ? "flat" : pct > 0 ? "raise" : "lower";
  const Icon = dir === "raise" ? ArrowUpRight : dir === "lower" ? ArrowDownRight : Minus;
  const tone =
    dir === "raise"
      ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
      : dir === "lower"
        ? "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
        : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]";
  const text =
    pct == null
      ? "—"
      : `${numberFormat(localeTag(locale), {
          maximumFractionDigits: 1,
          minimumFractionDigits: Math.abs(pct) < 10 ? 1 : 0,
          numberingSystem: "latn",
          signDisplay: "exceptZero",
        }).format(pct)}%`;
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
      {text}
    </span>
  );
}

export function ScopeChip({ scope, className }: { scope: BulkJobScope; className?: string }) {
  const { locale } = useLocale();
  const Icon = SCOPE_ICONS[scope.kind];
  const values = scopeValues(locale, scope);
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white"
        style={{ background: SCOPE_COLORS[scope.kind] }}
        aria-hidden
      >
        <Icon className="size-3.5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[var(--am-text-primary)]">
          {scope.kind === "items" ? values : scopeKindLabel(locale, scope.kind)}
        </span>
        {values && scope.kind !== "items" ? (
          <span className="block max-w-[180px] truncate text-[11px] text-[var(--am-text-muted)]">{values}</span>
        ) : null}
      </span>
    </span>
  );
}

/* ─────────────────────────── Notes ─────────────────────────── */

export function HonestyNote({ className }: { className?: string }) {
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
        <span className="font-medium">{tbx(locale, "bpx.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tbx(locale, "bpx.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}
