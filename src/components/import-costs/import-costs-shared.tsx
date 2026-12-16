"use client";

import type { ReactNode } from "react";
import {
  Anchor,
  Briefcase,
  CircleEllipsis,
  EyeOff,
  FileCheck2,
  Landmark,
  Package,
  Ship,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tic, type ImportCostsKey } from "@/i18n/import-costs";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { localeTag } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportCostAllocationMethod, ImportCostChargeKind, ImportCostStatus } from "@/types/import-cost";
import { numberFormat } from "@/lib/intl-cache";

export const TH =
  "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
export const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";
export const FIELD_CLASS =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";
export const CELL_FIELD_CLASS =
  "am-focus-ring h-8 w-full min-w-0 rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12.5px] text-[var(--am-text-primary)] disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

export const CHARGE_KIND_COLORS: Record<ImportCostChargeKind, string> = {
  freight: AM_CHART_PALETTE.primary,
  insurance: AM_CHART_PALETTE.secondary,
  customs: AM_CHART_PALETTE.warning,
  clearance: "var(--am-navy-800)",
  port: "var(--am-purple-600)",
  local_transport: AM_CHART_PALETTE.positive,
  admin: AM_CHART_PALETTE.muted,
  other: AM_CHART_PALETTE.benchmark,
};

export const CHARGE_KIND_ICONS: Record<ImportCostChargeKind, typeof Ship> = {
  freight: Ship,
  insurance: ShieldCheck,
  customs: Landmark,
  clearance: FileCheck2,
  port: Anchor,
  local_transport: Truck,
  admin: Briefcase,
  other: CircleEllipsis,
};

export const GOODS_COLOR = "color-mix(in srgb, var(--am-navy-900) 78%, var(--am-surface-raised))";
export const GoodsIcon = Package;

export function chargeKindLabel(locale: Locale, kind: ImportCostChargeKind): string {
  return tic(locale, `icx.charge.${kind}` as ImportCostsKey);
}

export function methodLabel(locale: Locale, method: ImportCostAllocationMethod): string {
  return tic(locale, `icx.method.${method}` as ImportCostsKey);
}

export function statusLabel(locale: Locale, status: ImportCostStatus): string {
  return tic(locale, `icx.status.${status}` as ImportCostsKey);
}

export const STATUS_TONE: Record<ImportCostStatus, StatusTone> = {
  draft: "inventory",
  pending_review: "pending",
  approved: "approved",
};

export const STATUS_COLORS: Record<ImportCostStatus, string> = {
  draft: AM_CHART_PALETTE.benchmark,
  pending_review: AM_CHART_PALETTE.warning,
  approved: AM_CHART_PALETTE.positive,
};

export function ImportCostStatusBadge({ status, className }: { status: ImportCostStatus; className?: string }) {
  const { locale } = useLocale();
  return <StatusBadge label={statusLabel(locale, status)} tone={STATUS_TONE[status]} className={className} />;
}

/** USD with configurable decimals (unit costs need cents). */
export function formatUsd(value: number, locale: Locale, digits = 2): string {
  const formatted = numberFormat(localeTag(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    numberingSystem: "latn",
  }).format(value);
  return `USD ${formatted}`;
}

export function formatPct(value: number | null, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const formatted = numberFormat(localeTag(locale), {
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(value);
  return `${formatted}%`;
}

export function personName(locale: Locale, en?: string | null, ar?: string | null) {
  return (locale === "ar" ? ar || en : en || ar) || "—";
}

/** Annex honesty — FE-local workflow, not server authorization / GL. */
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
        <span className="font-medium">{tic(locale, "icx.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tic(locale, "icx.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}

/** TA2-CVP-02-04 — honest denied state when the persona cannot see item cost. */
export function RestrictedState() {
  const { locale } = useLocale();
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-6 py-16 text-center shadow-[var(--am-shadow-card)]">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <EyeOff className="size-6" aria-hidden />
      </span>
      <p className="max-w-lg text-[13px] font-medium text-[var(--am-text-secondary)]">{tic(locale, "icx.restricted")}</p>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Ship;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="max-w-md text-[12.5px] font-medium text-[var(--am-text-secondary)]">{label}</p>
      {children}
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
}: {
  value: T;
  options: { id: T; label: string; count?: number }[];
  onChange: (id: T) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex h-8 max-w-full items-center overflow-x-auto rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={disabled}
          onClick={() => onChange(o.id)}
          className={cn(
            "am-focus-ring inline-flex h-full shrink-0 items-center gap-1 rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors disabled:cursor-not-allowed",
            value === o.id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] enabled:hover:text-[var(--am-text-primary)]",
          )}
        >
          {o.label}
          {o.count != null && o.count > 0 ? (
            <span
              className={cn(
                "min-w-[1.25rem] rounded-full px-1 text-center text-[10px] tabular-nums",
                value === o.id ? "bg-[var(--am-blue-100)]" : "bg-[var(--am-surface-raised)]",
              )}
            >
              {o.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** Charge-kind chip with its color dot. */
export function ChargeKindChip({ kind, className }: { kind: ImportCostChargeKind; className?: string }) {
  const { locale } = useLocale();
  const Icon = CHARGE_KIND_ICONS[kind];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white"
        style={{ background: CHARGE_KIND_COLORS[kind] }}
        aria-hidden
      >
        <Icon className="size-3.5" />
      </span>
      <span className="truncate font-semibold text-[var(--am-text-primary)]">{chargeKindLabel(locale, kind)}</span>
    </span>
  );
}
