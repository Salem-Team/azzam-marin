"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ClipboardCheck,
  PackageOpen,
  PackagePlus,
  SlidersHorizontal,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { to, type OpsKey } from "@/i18n/ops";
import { twx, type WarehousesHubKey } from "@/i18n/warehouses-hub";
import { cn } from "@/lib/cn";
import { formatCount, formatIsoDate, formatMoney } from "@/lib/format";
import type { StockBalanceStatus } from "@/lib/inventory-overview";
import type { StockMovementType } from "@/lib/inventory-stock-store";
import type { WarehouseStockBand } from "@/lib/warehouses/warehouse-details";
import type { MovementKindGroup } from "@/lib/warehouses/warehouses-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { WarehouseKind, WarehouseRecord } from "@/types/warehouse";
import { numberFormat } from "@/lib/intl-cache";

export const TH =
  "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
export const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";
export const SEARCH_CLASS =
  "am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px]";
export const SELECT_CLASS =
  "am-focus-ring h-8 rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12px] font-semibold text-[var(--am-text-primary)]";

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

/** Distinct series colors for per-warehouse charts. */
export const WAREHOUSE_SERIES = [
  AM_CHART_PALETTE.primary,
  "var(--am-navy-800)",
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.secondary,
  "var(--am-purple-600)",
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
];

export const FLOW_COLORS = {
  inbound: AM_CHART_PALETTE.positive,
  outbound: AM_CHART_PALETTE.primary,
  net: AM_CHART_PALETTE.warning,
} as const;

export const BAND_COLORS: Record<WarehouseStockBand, string> = {
  healthy: AM_CHART_PALETTE.positive,
  near: AM_CHART_PALETTE.warning,
  low: "var(--am-danger-600)",
  out: "var(--am-navy-800)",
  stagnant: AM_CHART_PALETTE.muted,
};

export const GROUP_COLORS: Record<MovementKindGroup, string> = {
  receipt: AM_CHART_PALETTE.positive,
  issue: AM_CHART_PALETTE.primary,
  transfer: "var(--am-purple-600)",
  adjustment: AM_CHART_PALETTE.warning,
};

export const GROUP_ICONS: Record<MovementKindGroup, LucideIcon> = {
  receipt: ArrowDownToLine,
  issue: ArrowUpFromLine,
  transfer: ArrowLeftRight,
  adjustment: SlidersHorizontal,
};

const MOVEMENT_TONE: Record<StockMovementType, StatusTone> = {
  receipt: "approved",
  issue: "out",
  transfer_out: "inTransit",
  transfer_in: "inTransit",
  adjustment: "pending",
};

export function warehouseName(w: Pick<WarehouseRecord, "nameEn" | "nameAr"> | undefined, locale: Locale): string {
  if (!w) return "—";
  return (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) || "—";
}

export function itemName(i: { nameEn: string; nameAr: string }, locale: Locale): string {
  return (locale === "ar" ? i.nameAr || i.nameEn : i.nameEn || i.nameAr) || "—";
}

export function kindLabel(locale: Locale, kind: WarehouseKind): string {
  return to(locale, `warehouses.kind.${kind}` as OpsKey);
}

export function usd(value: number | null, locale: Locale): string {
  return value == null ? "—" : formatMoney(value, "USD", locale);
}

export function egp(value: number | null, locale: Locale): string {
  return value == null ? "—" : formatMoney(value, "EGP", locale);
}

export function bucketLabel(key: string, bucket: "day" | "month", locale: Locale): string {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}

export function signed(qty: number, locale: Locale): string {
  const abs = formatCount(Math.abs(qty), locale);
  if (qty === 0) return abs;
  return qty < 0 ? `−${abs}` : `+${abs}`;
}

/* ─────────────────────────── Stock operations (Annex 01 §5 عمليات المخزون) ─────────────────────────── */

export type StockOpId = "receiveGoods" | "receive" | "issue" | "transfer" | "adjust" | "opening" | "stocktaking";

export const STOCK_OP_ICONS: Record<StockOpId, LucideIcon> = {
  receiveGoods: Truck,
  receive: PackagePlus,
  issue: PackageOpen,
  transfer: ArrowLeftRight,
  adjust: SlidersHorizontal,
  opening: ArrowDownToLine,
  stocktaking: ClipboardCheck,
};

/** Deep links into the operation screens, pre-selecting the warehouse where supported. */
export function stockOpHref(op: StockOpId, warehouseId?: string): string {
  const wh = warehouseId ? encodeURIComponent(warehouseId) : "";
  switch (op) {
    case "receiveGoods":
      return "/goods-receipts";
    case "transfer":
      return wh ? `/stock-transfers?from=${wh}` : "/stock-transfers";
    case "stocktaking":
      return wh ? `/stocktaking?warehouse=${wh}&create=1` : "/stocktaking?create=1";
    default:
      return wh ? `/stock-adjustments?mode=${op}&warehouseId=${wh}` : `/stock-adjustments?mode=${op}`;
  }
}

export const LOW_STOCK_ICON = TriangleAlert;

/* ─────────────────────────── Small building blocks ─────────────────────────── */

export function EmptyState({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children?: ReactNode }) {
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

export function MovementBadge({ type }: { type: StockMovementType }) {
  const { locale } = useLocale();
  return <StatusBadge label={twx(locale, `whx.mv.${type}` as WarehousesHubKey)} tone={MOVEMENT_TONE[type]} />;
}

export function StockStatusBadge({ status }: { status: StockBalanceStatus }) {
  const { locale } = useLocale();
  const tone: StatusTone = status === "available" ? "approved" : status === "low" ? "low" : "out";
  return <StatusBadge label={twx(locale, `whx.status.${status}` as WarehousesHubKey)} tone={tone} />;
}

export function WarehouseStatusBadge({ active }: { active: boolean }) {
  const { locale } = useLocale();
  return (
    <StatusBadge
      label={twx(locale, active ? "whx.status.active" : "whx.status.inactive")}
      tone={active ? "approved" : "inventory"}
    />
  );
}

/** Kind icon chip — tinted by warehouse kind. */
const KIND_TINT: Record<WarehouseKind, string> = {
  main: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  new_parts: "bg-[color-mix(in_srgb,var(--am-success-600)_15%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  used_parts: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  engines: "bg-[color-mix(in_srgb,var(--am-navy-800)_14%,var(--am-surface-raised))] text-[var(--am-navy-800)]",
  other: "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
};

export function KindChip({ kind, icon: Icon, className }: { kind: WarehouseKind; icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]", KIND_TINT[kind], className)} aria-hidden>
      <Icon className="size-[18px]" />
    </span>
  );
}

/** Healthy / low / out stacked bar for a warehouse row. */
export function HealthBar({ healthy, low, out }: { healthy: number; low: number; out: number }) {
  const { locale } = useLocale();
  const total = healthy + low + out;
  if (total === 0) return <span className="text-[11.5px] text-[var(--am-text-muted)]">—</span>;
  const segs = [
    { k: "healthy", v: healthy, c: BAND_COLORS.healthy, l: twx(locale, "whx.health.healthy") },
    { k: "low", v: low, c: BAND_COLORS.low, l: twx(locale, "whx.health.low") },
    { k: "out", v: out, c: BAND_COLORS.out, l: twx(locale, "whx.health.out") },
  ];
  return (
    <span className="flex min-w-[120px] flex-col gap-1">
      <span className="flex h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        {segs.map((s) =>
          s.v > 0 ? <span key={s.k} className="h-full" style={{ width: `${(s.v / total) * 100}%`, background: s.c }} /> : null,
        )}
      </span>
      <span className="flex items-center gap-2 text-[10.5px] font-semibold tabular-nums text-[var(--am-text-secondary)]">
        {segs.map((s) => (
          <span key={s.k} className="inline-flex items-center gap-1" title={s.l}>
            <span className="size-1.5 rounded-full" style={{ background: s.c }} aria-hidden />
            <span className="sr-only">{s.l}</span>
            {formatCount(s.v, locale)}
          </span>
        ))}
      </span>
    </span>
  );
}

/** qty ÷ min meter; 100% = at minimum, capped at 200% visually. */
export function CoverageMeter({ coverage, status }: { coverage: number | null; status: StockBalanceStatus }) {
  const { locale } = useLocale();
  if (coverage == null) return <span className="text-[11.5px] text-[var(--am-text-muted)]">—</span>;
  const pct = Math.max(0, coverage * 100);
  const color = status === "out" ? BAND_COLORS.out : status === "low" ? BAND_COLORS.low : pct < 125 ? BAND_COLORS.near : BAND_COLORS.healthy;
  return (
    <span className="flex min-w-[96px] items-center gap-2">
      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.min(100, pct / 2)}%`, background: color }} />
        <span className="absolute inset-y-0 start-1/2 w-px bg-[var(--am-border-strong,var(--am-border-default))]" />
      </span>
      <span className="text-[11.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {numberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0, numberingSystem: "latn" }).format(pct)}%
      </span>
    </span>
  );
}

export function ItemThumb({ src, code, size = 32 }: { src: string | null; code: string; size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-[var(--am-surface-page)] text-[10px] font-bold text-[var(--am-blue-700)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {src ? <Image src={src} alt="" fill className="object-cover" sizes={`${size}px`} /> : code.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function HonestyNote({ className }: { className?: string }) {
  const { locale } = useLocale();
  return (
    <p
      role="note"
      className={cn(
        "rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]",
        className,
      )}
    >
      {twx(locale, "whx.honesty")}
    </p>
  );
}
