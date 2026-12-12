"use client";

import {
  Filter,
  Fuel,
  PackageSearch,
  Snowflake,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { useItemImageSrc } from "@/hooks/use-item-image-src";
import { tsp } from "@/i18n/spare-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import type { SpareStockHealth } from "@/lib/spare-parts-overview";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, PartCategoryId } from "@/types/catalog";

export const SPARE_CATEGORY_ICONS: Record<PartCategoryId, LucideIcon> = {
  filters: Filter,
  engine_parts: Wrench,
  fuel: Fuel,
  cooling: Snowflake,
  electrical: Zap,
  other: PackageSearch,
};

export const SPARE_HEALTH_COLORS: Record<SpareStockHealth, string> = {
  ok: AM_CHART_PALETTE.positive,
  below_min: AM_CHART_PALETTE.warning,
  out: "var(--am-danger-600)",
  no_ledger: AM_CHART_PALETTE.muted,
};

export function PartThumb({
  item,
  category,
  size = "md",
}: {
  item: CatalogItem | undefined;
  category: PartCategoryId;
  size?: "md" | "lg";
}) {
  const src = useItemImageSrc(item?.id ?? "", item?.imageSrc ?? null);
  const Icon = SPARE_CATEGORY_ICONS[category];
  const box = size === "lg" ? "size-12 rounded-full" : "size-9 rounded-[9px]";
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- blob/data URLs from the browser image store
      <img
        src={src}
        alt=""
        className={cn(box, "shrink-0 border border-[var(--am-border-default)] bg-white object-cover")}
      />
    );
  }
  return (
    <span
      className={cn(
        box,
        "inline-flex shrink-0 items-center justify-center bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
      )}
      aria-hidden
    >
      <Icon className={size === "lg" ? "size-6" : "size-4"} />
    </span>
  );
}

export function StockMeter({
  qty,
  min,
  unit,
  health,
}: {
  qty: number;
  min: number;
  unit: string;
  health: SpareStockHealth;
}) {
  const { locale } = useLocale();
  if (health === "no_ledger") {
    return (
      <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tsp(locale, "sp.list.noLedger")}</span>
    );
  }
  const scale = Math.max(min * 2, qty, 1);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="flex items-baseline gap-1 tabular-nums" dir="ltr">
        <span
          className={cn(
            "text-[13px] font-extrabold",
            health === "out"
              ? "text-[var(--am-danger-600)]"
              : health === "below_min"
                ? "text-[var(--am-warning-600)]"
                : "text-[var(--am-text-primary)]",
          )}
        >
          {formatCount(qty, locale)}
        </span>
        <span className="text-[11px] text-[var(--am-text-muted)]">
          / {formatCount(min, locale)} {unit}
        </span>
      </span>
      <span className="relative h-1.5 w-full max-w-[120px] overflow-hidden rounded-full bg-[var(--am-surface-page)]">
        <span
          className="absolute inset-y-0 start-0 rounded-full"
          style={{ width: `${Math.min(100, (qty / scale) * 100)}%`, background: SPARE_HEALTH_COLORS[health] }}
        />
        {min > 0 ? (
          <span
            className="absolute inset-y-0 w-px bg-[var(--am-text-secondary)] opacity-50"
            style={{ insetInlineStart: `${(min / scale) * 100}%` }}
            aria-hidden
          />
        ) : null}
      </span>
    </div>
  );
}

