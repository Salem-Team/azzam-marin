"use client";

import {
  Anchor,
  Factory,
  FileCheck2,
  Landmark,
  Lock,
  MapPinned,
  PackageCheck,
  PackageOpen,
  ShieldAlert,
  Ship,
} from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tis, type ImportShipmentsKey } from "@/i18n/import-shipments";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import type { CustomsStatus } from "@/lib/import-shipment-stages";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportShipmentStage, ImportShipmentStatus } from "@/types/import-shipment";
import type { SupplierRecord } from "@/types/supplier";

export type IconType = typeof Ship;

export const STAGE_ICONS: Record<ImportShipmentStage, IconType> = {
  at_factory: Factory,
  preparing: PackageOpen,
  in_transit: Ship,
  at_port: Anchor,
  in_customs: Landmark,
  customs_cleared: FileCheck2,
  arrived: MapPinned,
  received: PackageCheck,
  closed: Lock,
};

export const STAGE_COLORS: Record<ImportShipmentStage, string> = {
  at_factory: AM_CHART_PALETTE.benchmark,
  preparing: AM_CHART_PALETTE.muted,
  in_transit: AM_CHART_PALETTE.primary,
  at_port: AM_CHART_PALETTE.secondary,
  in_customs: AM_CHART_PALETTE.warning,
  customs_cleared: "var(--am-purple-600)",
  arrived: "var(--am-navy-800)",
  received: AM_CHART_PALETTE.positive,
  closed: "color-mix(in srgb, var(--am-success-600) 55%, var(--am-navy-900))",
};

export const STATUS_TONE: Record<ImportShipmentStatus, StatusTone> = {
  draft: "inventory",
  in_transit: "inTransit",
  arrived: "pending",
  cleared: "pricing",
  closed: "approved",
  cancelled: "out",
};

export const CUSTOMS_TONE: Record<CustomsStatus, StatusTone> = {
  not_started: "inventory",
  awaiting: "pending",
  in_progress: "pending",
  cleared: "approved",
};

export function stageLabel(locale: Locale, stage: ImportShipmentStage, short = false): string {
  return tis(locale, `shp.${short ? "stageShort" : "stage"}.${stage}` as ImportShipmentsKey);
}

export function statusLabel(locale: Locale, status: ImportShipmentStatus): string {
  return tis(locale, `shp.status.${status}` as ImportShipmentsKey);
}

export function customsLabel(locale: Locale, customs: CustomsStatus): string {
  return tis(locale, `shp.customs.${customs}` as ImportShipmentsKey);
}

export function supplierName(locale: Locale, supplier: SupplierRecord | undefined, fallback = "—"): string {
  if (!supplier) return fallback;
  return locale === "ar" ? supplier.nameAr || supplier.nameEn : supplier.nameEn || supplier.nameAr;
}

export function ShipmentStatusBadge({ status, className }: { status: ImportShipmentStatus; className?: string }) {
  const { locale } = useLocale();
  return <StatusBadge label={statusLabel(locale, status)} tone={STATUS_TONE[status]} className={className} />;
}

/** Stage chip with its colour well — used in tables, cards and the tracker. */
export function StageChip({
  stage,
  cancelled,
  short,
  className,
}: {
  stage: ImportShipmentStage;
  cancelled?: boolean;
  short?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const Icon = STAGE_ICONS[stage];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", cancelled && "opacity-55", className)}>
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white"
        style={{ background: cancelled ? "var(--am-text-muted)" : STAGE_COLORS[stage] }}
        aria-hidden
      >
        <Icon className="size-3.5" />
      </span>
      <span className={cn("truncate text-[12px] font-semibold text-[var(--am-text-primary)]", cancelled && "line-through")}>
        {stageLabel(locale, stage, short)}
      </span>
    </span>
  );
}

/** Thin received / expected meter. */
export function ReceiptMeter({ pct, className }: { pct: number; className?: string }) {
  const { locale } = useLocale();
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <span className={cn("flex min-w-[84px] items-center justify-end gap-2", className)}>
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span
          className={cn("block h-full rounded-full", clamped >= 100 ? "bg-[var(--am-success-600)]" : "bg-[var(--am-blue-700)]")}
          style={{ width: `${clamped}%` }}
        />
      </span>
      <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {formatCount(Math.round(clamped), locale)}%
      </span>
    </span>
  );
}

/** ETA cell text — days to / past ETA. */
export function etaHint(locale: Locale, daysToEta: number | null, delayed: boolean): string {
  if (daysToEta == null) return "";
  if (delayed) return tis(locale, "shp.table.daysLate", { n: formatCount(-daysToEta, locale) });
  if (daysToEta === 0) return tis(locale, "shp.table.today");
  if (daysToEta > 0) return tis(locale, "shp.table.inDays", { n: formatCount(daysToEta, locale) });
  return "";
}

/** Annex honesty — FE-local tracking, not a server record / customs filing. */
export function ShipmentsHonestyNote({ className }: { className?: string }) {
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
        <span className="font-medium">{tis(locale, "shp.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tis(locale, "shp.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}

