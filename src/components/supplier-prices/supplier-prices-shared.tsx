"use client";

import type { ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CircleDot,
  ClipboardList,
  EyeOff,
  FileText,
  Minus,
  ShieldAlert,
  Ship,
} from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tspp, type SupplierPricesKey } from "@/i18n/supplier-prices";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { localeTag } from "@/lib/format";
import {
  importShipmentDetailsHref,
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
  sparePartDetailsHref,
} from "@/lib/record-routes";
import type { SupplierPriceHistoryRow, SupplierPriceSource } from "@/lib/supplier-price-history";
import type { PriceMovement } from "@/lib/supplier-prices-overview";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, SparePartRecord } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { numberFormat } from "@/lib/intl-cache";

export const TH =
  "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
export const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

export const SOURCE_COLORS: Record<SupplierPriceSource, string> = {
  purchase_order: AM_CHART_PALETTE.primary,
  purchase_invoice: "var(--am-navy-800)",
  import_shipment: AM_CHART_PALETTE.secondary,
};

export const SOURCE_ICONS: Record<SupplierPriceSource, typeof Ship> = {
  purchase_order: ClipboardList,
  purchase_invoice: FileText,
  import_shipment: Ship,
};

/** Purchase prices: an increase costs money (red), a decrease saves (green). */
export const MOVEMENT_COLORS: Record<PriceMovement, string> = {
  up: AM_CHART_PALETTE.negative,
  down: AM_CHART_PALETTE.positive,
  flat: AM_CHART_PALETTE.primary,
  single: AM_CHART_PALETTE.benchmark,
};

export const MOVEMENT_ICONS: Record<PriceMovement, typeof Ship> = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  flat: Minus,
  single: CircleDot,
};

export function sourceLabel(locale: Locale, source: SupplierPriceSource): string {
  return tspp(locale, `spp.source.${source}` as SupplierPricesKey);
}

export function movementLabel(locale: Locale, movement: PriceMovement): string {
  return tspp(locale, `spp.move.${movement}` as SupplierPricesKey);
}

export function documentStatusLabel(locale: Locale, status: string): string {
  const key = `spp.st.${status}` as SupplierPricesKey;
  const label = tspp(locale, key);
  return label === key ? status : label;
}

export function sourceDocumentHref(row: Pick<SupplierPriceHistoryRow, "source" | "sourceDocumentId">): string {
  if (row.source === "purchase_order") return purchaseOrderDetailsHref(row.sourceDocumentId);
  if (row.source === "purchase_invoice") return purchaseInvoiceDetailsHref(row.sourceDocumentId);
  return importShipmentDetailsHref(row.sourceDocumentId);
}

/** Unit prices need decimals — `formatMoney` rounds USD to whole units. */
export function formatUnitPrice(value: number | null | undefined, currency: "USD" | "EGP", locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const formatted = numberFormat(localeTag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    numberingSystem: "latn",
  }).format(value);
  return `${currency === "USD" ? "USD" : "EGP"} ${formatted}`;
}

export function formatSignedPct(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const formatted = numberFormat(localeTag(locale), {
    maximumFractionDigits: 1,
    minimumFractionDigits: Math.abs(value) < 10 ? 1 : 0,
    numberingSystem: "latn",
    signDisplay: "exceptZero",
  }).format(value);
  return `${formatted}%`;
}

export function partyName(locale: Locale, en?: string | null, ar?: string | null): string {
  return (locale === "ar" ? ar || en : en || ar) || "—";
}

/* ───────────── Item lookup (Items + Spare Parts stay separate leaves) ───────────── */

export interface ItemRef {
  item: CatalogItem | undefined;
  spare: SparePartRecord | undefined;
  name: string;
  partNumber: string;
  href: string | null;
}

export function resolveItem(
  locale: Locale,
  itemId: string,
  itemCode: string,
  items: ReadonlyMap<string, CatalogItem>,
  sparesByItem: ReadonlyMap<string, SparePartRecord>,
): ItemRef {
  const item = items.get(itemId);
  const spare = sparesByItem.get(itemId);
  return {
    item,
    spare,
    name: item ? partyName(locale, item.nameEn, item.nameAr) : "",
    partNumber: spare?.partNumber || item?.partNumber || "",
    href: spare ? sparePartDetailsHref(spare.id) : item ? itemDetailsHref(item.itemCode || itemCode) : null,
  };
}

/* ───────────── Badges & chips ───────────── */

export function ChangeBadge({
  pct,
  movement,
  className,
  size = "sm",
}: {
  pct: number | null;
  movement: PriceMovement;
  className?: string;
  size?: "sm" | "md";
}) {
  const { locale } = useLocale();
  const Icon = MOVEMENT_ICONS[movement];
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
      {movement === "single" ? movementLabel(locale, "single") : formatSignedPct(pct, locale)}
    </span>
  );
}

export function SourceChip({ source, className }: { source: SupplierPriceSource; className?: string }) {
  const { locale } = useLocale();
  const Icon = SOURCE_ICONS[source];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white"
        style={{ background: SOURCE_COLORS[source] }}
        aria-hidden
      >
        <Icon className="size-3.5" />
      </span>
      <span className="truncate font-semibold text-[var(--am-text-primary)]">{sourceLabel(locale, source)}</span>
    </span>
  );
}

/** Min–max track with the last price marker (informational, TA2-SPH-02-05). */
export function RangeTrack({
  min,
  max,
  value,
  className,
}: {
  min: number;
  max: number;
  value: number;
  className?: string;
}) {
  const span = max - min;
  const pos = span > 0 ? ((value - min) / span) * 100 : 50;
  return (
    <span className={cn("relative block h-1.5 w-full rounded-full bg-[var(--am-surface-page)]", className)} aria-hidden>
      <span className="absolute inset-y-0 start-0 end-0 rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_22%,var(--am-surface-page))]" />
      <span
        className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-[var(--am-surface-raised)] bg-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)] -translate-x-1/2 rtl:translate-x-1/2"
        style={{ insetInlineStart: `${pos}%` }}
      />
    </span>
  );
}

/** Tiny inline price sparkline (no axes) for table rows. */
export function Sparkline({
  values,
  color = "var(--am-blue-700)",
  className,
}: {
  values: number[];
  color?: string;
  className?: string;
}) {
  if (values.length < 2) {
    return <span className={cn("block h-6 w-16", className)} aria-hidden />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 64;
  const h = 22;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 4) + 2;
    const y = h - 2 - ((v - min) / span) * (h - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lastPt = pts[pts.length - 1]!.split(",");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-6 w-16 overflow-visible rtl:-scale-x-100", className)} aria-hidden>
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lastPt[0]} cy={lastPt[1]} r="2.4" fill={color} />
    </svg>
  );
}

/* ───────────── Notes & states ───────────── */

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
        <span className="font-medium">{tspp(locale, "spp.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tspp(locale, "spp.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}

/** TA2-SPH-AC-05 / TA2-CVP-02-04 — honest denied state. */
export function RestrictedState() {
  const { locale } = useLocale();
  return (
    <div className="relative z-[1] flex flex-col items-center justify-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-6 py-16 text-center shadow-[var(--am-shadow-card)]">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <EyeOff className="size-6" aria-hidden />
      </span>
      <p className="max-w-lg text-[13px] font-medium text-[var(--am-text-secondary)]">{tspp(locale, "spp.restricted")}</p>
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
}: {
  value: T;
  options: { id: T; label: string; count?: number; color?: string }[];
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex h-8 max-w-full items-center overflow-x-auto rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5 [scrollbar-width:none]"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "am-focus-ring inline-flex h-full shrink-0 items-center gap-1.5 rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
            value === o.id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
          )}
        >
          {o.color ? <span className="size-1.5 rounded-full" style={{ background: o.color }} aria-hidden /> : null}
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
