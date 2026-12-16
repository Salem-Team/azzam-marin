"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsh, type SuppliersHubKey } from "@/i18n/suppliers-hub";
import type { ApAgingBucket } from "@/lib/accounts-payable";
import { cn } from "@/lib/cn";
import { formatCount, formatMoney, localeTag } from "@/lib/format";
import type { Split } from "@/lib/suppliers-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import { numberFormat, dateTimeFormat } from "@/lib/intl-cache";

const AVATAR_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.benchmark,
  AM_CHART_PALETTE.muted,
] as const;

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

/** Aging tone ramp: not due → 90+ days past due. */
export const AP_AGING_COLORS: Record<ApAgingBucket, string> = {
  not_due: "var(--am-success-600)",
  d1_30: "var(--am-blue-700)",
  d31_60: "var(--am-warning-600)",
  d61_90: "color-mix(in srgb, var(--am-warning-600) 45%, var(--am-danger-600))",
  d90_plus: "var(--am-danger-600)",
};

export function supplierName(row: { nameEn: string; nameAr: string }, locale: Locale) {
  return locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr;
}

export function avatarColor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

export function usdCompact(value: number, locale: Locale): string {
  const formatted = numberFormat(localeTag(locale), {
    notation: "compact",
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(value);
  return `$${formatted}`;
}

export function monthLabel(key: string, locale: Locale, withYear = true): string {
  return dateTimeFormat(localeTag(locale), {
    month: "short",
    ...(withYear ? { year: "2-digit" as const } : {}),
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${key.length === 7 ? `${key}-01` : key}T12:00:00Z`));
}

/** Primary USD figure plus EGP only when present — currencies never summed. */
export function splitParts(split: Split, locale: Locale): { primary: string; secondary: string | null } {
  if (split.USD <= 0.009 && split.EGP > 0.009) return { primary: formatMoney(split.EGP, "EGP", locale), secondary: null };
  return {
    primary: formatMoney(split.USD, "USD", locale),
    secondary: split.EGP > 0.009 ? formatMoney(split.EGP, "EGP", locale) : null,
  };
}

export function SplitAmount({ split, className }: { split: Split; className?: string }) {
  const { locale } = useLocale();
  const { primary, secondary } = splitParts(split, locale);
  return (
    <span className={cn("inline-flex flex-col items-end leading-tight", className)} dir="ltr">
      <span>{primary}</span>
      {secondary ? <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{secondary}</span> : null}
    </span>
  );
}

export function SupplierAvatar({ name, seed, size = "md" }: { name: string; seed: string; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white",
        size === "sm" ? "size-8 text-[12px]" : "size-9 text-[13px]",
      )}
      style={{ background: avatarColor(seed) }}
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function ApAgingBadge({ bucket }: { bucket: ApAgingBucket | null }) {
  const { locale } = useLocale();
  if (!bucket) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={{
        color: AP_AGING_COLORS[bucket],
        background: `color-mix(in srgb, ${AP_AGING_COLORS[bucket]} 13%, var(--am-surface-raised))`,
      }}
    >
      <span className="size-1.5 rounded-full" style={{ background: AP_AGING_COLORS[bucket] }} aria-hidden />
      {tsh(locale, `sh.aging.${bucket}` as SuppliersHubKey)}
    </span>
  );
}

export function ApAgingBars({
  aging,
  compact = false,
}: {
  aging: { bucket: ApAgingBucket; USD: number; EGP: number; invoiceCount: number; usdEq?: number }[];
  compact?: boolean;
}) {
  const { locale } = useLocale();
  const max = Math.max(...aging.map((a) => a.usdEq ?? a.USD), 1);
  return (
    <ul className={cn("flex flex-col", compact ? "gap-2" : "flex-1 justify-between gap-2.5")}>
      {aging.map((a) => {
        const value = a.usdEq ?? a.USD;
        const parts = splitParts({ USD: a.USD, EGP: a.EGP }, locale);
        return (
          <li key={a.bucket} className="min-w-0">
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="inline-flex flex-wrap items-center gap-1.5 font-semibold text-[var(--am-text-secondary)]">
                <span className="size-2 rounded-full" style={{ background: AP_AGING_COLORS[a.bucket] }} aria-hidden />
                {tsh(locale, `sh.aging.${a.bucket}` as SuppliersHubKey)}
                {a.invoiceCount > 0 ? (
                  <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">
                    · {formatCount(a.invoiceCount, locale)} {tsh(locale, "sh.aging.invoices")}
                  </span>
                ) : null}
              </span>
              <span className="text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {parts.primary}
                {parts.secondary ? (
                  <span className="ms-1 text-[10.5px] font-semibold text-[var(--am-text-muted)]">+ {parts.secondary}</span>
                ) : null}
              </span>
            </div>
            <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${value > 0 ? Math.max((value / max) * 100, 3) : 0}%`,
                  background: AP_AGING_COLORS[a.bucket],
                }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function HubEmptyState({
  icon: Icon,
  label,
  action,
  tone = "blue",
}: {
  icon: LucideIcon;
  label: string;
  action?: ReactNode;
  tone?: "blue" | "green";
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
      <span
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-full",
          tone === "green"
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{label}</p>
      {action}
    </div>
  );
}

/** Amber status line for honesty notes (FX gaps, draft exclusions). */
export function HubNotice({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p
      role="status"
      className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
    >
      <Icon className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
