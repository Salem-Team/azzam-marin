"use client";

import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, CircleDollarSign, Hand, Layers, Minus, Percent, RefreshCw, ShieldAlert } from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tpl, type PriceListsKey } from "@/i18n/price-lists-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { localeTag } from "@/lib/format";
import type { LineStatus, PendingState } from "@/lib/price-lists-overview";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PriceHistorySource, PriceListBasis, PriceListStatus, PricingCurrency } from "@/types/pricing";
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

export const CURRENCY_COLORS: Record<PricingCurrency, string> = {
  USD: AM_CHART_PALETTE.primary,
  EGP: "var(--am-navy-800)",
};

export const SOURCE_COLORS: Record<PriceHistorySource, string> = {
  price_list_manual: AM_CHART_PALETTE.primary,
  bulk_update: "var(--am-navy-800)",
  auto_reprice: AM_CHART_PALETTE.secondary,
};

export const SOURCE_ICONS: Record<PriceHistorySource, typeof Hand> = {
  price_list_manual: Hand,
  bulk_update: Layers,
  auto_reprice: RefreshCw,
};

export const BASIS_ICONS: Record<PriceListBasis, typeof Hand> = {
  manual: Hand,
  fx_linked: CircleDollarSign,
  margin_on_cost: Percent,
};

export const BASES: readonly PriceListBasis[] = ["manual", "fx_linked", "margin_on_cost"];

export function sourceLabel(locale: Locale, source: PriceHistorySource) {
  return tpl(locale, `pl.source.${source}` as PriceListsKey);
}

export function basisLabel(locale: Locale, basis: PriceListBasis | undefined) {
  return tpl(locale, `pl.basis.${basis ?? "manual"}` as PriceListsKey);
}

export function listName(locale: Locale, list: { nameEn: string; nameAr: string }) {
  return (locale === "ar" ? list.nameAr || list.nameEn : list.nameEn || list.nameAr) || "—";
}

export function formatFx(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return numberFormat(localeTag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
    numberingSystem: "latn",
  }).format(value);
}

export function formatPct(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${numberFormat(localeTag(locale), { maximumFractionDigits: 1, numberingSystem: "latn" }).format(value)}%`;
}

/* ───────────── Pills ───────────── */

export function ListStatusPill({ status, onNavy }: { status: PriceListStatus; onNavy?: boolean }) {
  const { locale } = useLocale();
  const active = status === "active";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
        onNavy
          ? "bg-white/15 text-white"
          : active
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", active ? "bg-[var(--am-success-600)]" : onNavy ? "bg-white/60" : "bg-[var(--am-text-muted)]")}
        aria-hidden
      />
      {tpl(locale, active ? "pl.status.active" : "pl.status.inactive")}
    </span>
  );
}

const LINE_TONE: Record<LineStatus | "pending", string> = {
  active: "bg-[color-mix(in_srgb,var(--am-success-600)_13%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  scheduled: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  expired: "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
  pending: "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
};

export function LineStatusBadge({ status }: { status: LineStatus | "pending" }) {
  const { locale } = useLocale();
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold", LINE_TONE[status])}>
      {tpl(locale, `pl.line.${status}` as PriceListsKey)}
    </span>
  );
}

const PENDING_TONE: Record<PendingState, string> = {
  pending: LINE_TONE.pending,
  approved: LINE_TONE.active,
  rejected: "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  returned: "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  cancelled: LINE_TONE.expired,
};

export function PendingStateBadge({ state }: { state: PendingState }) {
  const { locale } = useLocale();
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold", PENDING_TONE[state])}>
      {tpl(locale, `pl.d.pending.st.${state}` as PriceListsKey)}
    </span>
  );
}

export function CurrencyChip({ currency, className }: { currency: PricingCurrency; className?: string }) {
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[10.5px] font-extrabold text-white", className)}
      style={{ background: CURRENCY_COLORS[currency] }}
      dir="ltr"
    >
      {currency}
    </span>
  );
}

export function BasisChip({ basis }: { basis: PriceListBasis | undefined }) {
  const { locale } = useLocale();
  const Icon = BASIS_ICONS[basis ?? "manual"];
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
      <Icon className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
      <span className="truncate">{basisLabel(locale, basis)}</span>
    </span>
  );
}

export function SourceChip({ source, compact }: { source: PriceHistorySource; compact?: boolean }) {
  const { locale } = useLocale();
  const Icon = SOURCE_ICONS[source];
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: SOURCE_COLORS[source] }} aria-hidden>
        <Icon className="size-3.5" />
      </span>
      {compact ? <span className="sr-only">{sourceLabel(locale, source)}</span> : <span className="truncate font-semibold text-[var(--am-text-primary)]">{sourceLabel(locale, source)}</span>}
    </span>
  );
}

/** Selling prices: a raise is neutral-blue, a cut is warning — neither is "bad" by itself. */
export function DeltaBadge({ pct, className }: { pct: number | null; className?: string }) {
  const { locale } = useLocale();
  if (pct == null) return <span className="text-[11px] text-[var(--am-text-muted)]">—</span>;
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
  const tone =
    pct > 0
      ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
      : pct < 0
        ? "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
        : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]";
  const formatted = numberFormat(localeTag(locale), {
    maximumFractionDigits: 1,
    minimumFractionDigits: Math.abs(pct) < 10 ? 1 : 0,
    numberingSystem: "latn",
    signDisplay: "exceptZero",
  }).format(pct);
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums", tone, className)} dir="ltr">
      <Icon className="size-3" aria-hidden />
      {formatted}%
    </span>
  );
}

export function HonestyNote({ className, children }: { className?: string; children?: ReactNode }) {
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
        <span className="font-medium">{children ?? tpl(locale, "pl.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tpl(locale, "pl.actingAs")}: <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}

export function priceListErrorMessage(locale: Locale, code: string): string {
  switch (code) {
    case "duplicate-code":
      return tpl(locale, "pl.e.codeTaken");
    case "invalid-margin":
      return tpl(locale, "pl.e.margin");
    case "invalid-dates":
      return tpl(locale, "pl.e.dates");
    case "invalid-price":
      return tpl(locale, "pl.e.price");
    case "line-pending":
      return tpl(locale, "pl.e.pending");
    case "reason-required":
      return tpl(locale, "pl.p.reasonRequired");
    case "fx-required":
      return tpl(locale, "pl.f.copyNoFx");
    default:
      return tpl(locale, "pl.toast.error");
  }
}
