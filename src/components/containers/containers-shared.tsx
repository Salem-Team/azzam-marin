"use client";

import type { ReactNode } from "react";
import {
  Anchor,
  Ban,
  CheckCircle2,
  Factory,
  FileCheck2,
  Landmark,
  Lock,
  PackageCheck,
  PackageOpen,
  Ship,
  ShieldAlert,
  Truck,
} from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tcn, type ContainersKey } from "@/i18n/containers-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { formatDateTime, localeTag } from "@/lib/format";
import { IMPORT_SHIPMENT_STAGES, stageIndex } from "@/lib/import-shipment-stages";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportShipmentRecord, ImportShipmentStage, ImportShipmentStatusHistoryEntry } from "@/types/import-shipment";
import { numberFormat } from "@/lib/intl-cache";

export type IconType = typeof Ship;

export const STAGE_COLORS: Record<ImportShipmentStage, string> = {
  at_factory: AM_CHART_PALETTE.muted,
  preparing: AM_CHART_PALETTE.benchmark,
  in_transit: AM_CHART_PALETTE.primary,
  at_port: AM_CHART_PALETTE.secondary,
  in_customs: AM_CHART_PALETTE.warning,
  customs_cleared: "var(--am-purple-600)",
  arrived: "var(--am-blue-700)",
  received: AM_CHART_PALETTE.positive,
  closed: "var(--am-navy-800)",
};

export const STAGE_ICONS: Record<ImportShipmentStage, IconType> = {
  at_factory: Factory,
  preparing: PackageOpen,
  in_transit: Ship,
  at_port: Anchor,
  in_customs: Landmark,
  customs_cleared: FileCheck2,
  arrived: Truck,
  received: PackageCheck,
  closed: Lock,
};

export const CANCELLED_COLOR = AM_CHART_PALETTE.negative;

export function stageLabel(locale: Locale, stage: ImportShipmentStage | "cancelled"): string {
  return tcn(locale, `cnt.stage.${stage}` as ContainersKey);
}

export function personName(locale: Locale, en?: string | null, ar?: string | null) {
  return (locale === "ar" ? ar || en : en || ar) || "—";
}

export function formatUsd(value: number, locale: Locale, digits = 0): string {
  const formatted = numberFormat(localeTag(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    numberingSystem: "latn",
  }).format(value);
  return `USD ${formatted}`;
}

export function formatPct(value: number | null, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${numberFormat(localeTag(locale), { maximumFractionDigits: 0, numberingSystem: "latn" }).format(value)}%`;
}

export function formatQty(value: number, locale: Locale, digits = 0): string {
  return numberFormat(localeTag(locale), { maximumFractionDigits: digits, numberingSystem: "latn" }).format(value);
}

/** Stage pill (soft tinted well with the stage color). */
export function StageBadge({
  stage,
  cancelled,
  className,
}: {
  stage: ImportShipmentStage;
  cancelled?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const color = cancelled ? CANCELLED_COLOR : STAGE_COLORS[stage];
  const Icon = cancelled ? Ban : STAGE_ICONS[stage];
  return (
    <span
      className={cn("inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[10.5px] font-bold leading-4", className)}
      style={{ background: `color-mix(in srgb, ${color} 15%, var(--am-surface-raised))`, color }}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{stageLabel(locale, cancelled ? "cancelled" : stage)}</span>
    </span>
  );
}

/** Square icon well in the stage color. */
export function StageIconWell({ stage, cancelled, size = "md" }: { stage: ImportShipmentStage; cancelled?: boolean; size?: "sm" | "md" }) {
  const color = cancelled ? CANCELLED_COLOR : STAGE_COLORS[stage];
  const Icon = cancelled ? Ban : STAGE_ICONS[stage];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-[9px]", size === "sm" ? "size-7" : "size-8")}
      style={{ background: `color-mix(in srgb, ${color} 16%, var(--am-surface-raised))`, color }}
      aria-hidden
    >
      <Icon className="size-4" />
    </span>
  );
}

/** Latest history entry that reached each stage (for dates on the stepper). */
export function stageReachedAt(
  history: readonly ImportShipmentStatusHistoryEntry[],
): Partial<Record<ImportShipmentStage, ImportShipmentStatusHistoryEntry>> {
  const out: Partial<Record<ImportShipmentStage, ImportShipmentStatusHistoryEntry>> = {};
  for (const e of history) if (e.stage) out[e.stage] = e;
  return out;
}

/** Horizontal 9-step tracker (TA2-CSM-02-01) — scrolls on narrow screens. */
export function StageStepper({
  shipment,
  stage,
  className,
}: {
  shipment: ImportShipmentRecord;
  stage: ImportShipmentStage;
  className?: string;
}) {
  const { locale } = useLocale();
  const cancelled = shipment.status === "cancelled";
  const current = stageIndex(stage);
  const reached = stageReachedAt(shipment.statusHistory ?? []);
  return (
    <div className={cn("overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]", className)}>
      <ol className="flex min-w-[860px] items-start px-3 py-3.5">
        {IMPORT_SHIPMENT_STAGES.map((s, i) => {
          const done = i < current || (i === current && s === "closed");
          const isCurrent = i === current && !cancelled && s !== "closed";
          const Icon = STAGE_ICONS[s];
          const color = STAGE_COLORS[s];
          const entry = reached[s];
          return (
            <li key={s} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
              {i > 0 ? (
                <span
                  className="absolute top-[15px] h-[3px] rounded-full ltr:right-1/2 ltr:left-[-50%] rtl:left-1/2 rtl:right-[-50%]"
                  style={{ background: i <= current && !cancelled ? STAGE_COLORS[IMPORT_SHIPMENT_STAGES[i]!] : "var(--am-border-default)" }}
                  aria-hidden
                />
              ) : null}
              <span
                className={cn(
                  "relative z-[1] inline-flex size-8 items-center justify-center rounded-full border-2 am-transition-colors",
                  isCurrent && "ring-4 ring-[color-mix(in_srgb,var(--am-blue-700)_16%,transparent)]",
                )}
                style={
                  done || isCurrent
                    ? { background: color, borderColor: color, color: "white" }
                    : { background: "var(--am-surface-raised)", borderColor: "var(--am-border-default)", color: "var(--am-text-muted)" }
                }
                aria-current={isCurrent ? "step" : undefined}
              >
                {done && !isCurrent ? <CheckCircle2 className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
              </span>
              <span
                className={cn(
                  "line-clamp-2 px-1 text-[11px] font-bold leading-tight",
                  isCurrent ? "text-[var(--am-text-primary)]" : done ? "text-[var(--am-text-secondary)]" : "text-[var(--am-text-muted)]",
                )}
              >
                {stageLabel(locale, s)}
              </span>
              <span className="text-[10px] tabular-nums text-[var(--am-text-muted)]">{entry ? formatDateTime(entry.at, locale) : " "}</span>
            </li>
          );
        })}
      </ol>
      {cancelled ? (
        <p className="flex items-center gap-2 border-t border-[var(--am-border-default)] px-4 py-2 text-[12px] font-bold text-[var(--am-danger-600)]">
          <Ban className="size-3.5" aria-hidden />
          {tcn(locale, "cnt.d.cancelled")}
        </p>
      ) : null}
    </div>
  );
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
        <span className="font-medium">{tcn(locale, "cnt.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tcn(locale, "cnt.actingAs")}: <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}

export function EmptyState({ icon: Icon, label, children }: { icon: IconType; label: string; children?: ReactNode }) {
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
}: {
  value: T;
  options: { id: T; label: string; count?: number }[];
  onChange: (id: T) => void;
  label: string;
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
          onClick={() => onChange(o.id)}
          className={cn(
            "am-focus-ring inline-flex h-full shrink-0 items-center gap-1 rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
            value === o.id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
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

export const TH =
  "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
export const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";
export const INPUT =
  "am-focus-ring h-10 w-full min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)] disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-muted)]";
export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;
