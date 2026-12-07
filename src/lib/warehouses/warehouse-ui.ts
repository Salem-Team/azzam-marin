/**
 * Shared presentation helpers for warehouse / inventory overview UI.
 * No store mutations — display-only.
 */

import {
  Boxes,
  Cog,
  Package,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import type { StockBalanceStatus } from "@/lib/inventory-overview";
import type { StockMovementType } from "@/lib/inventory-stock-store";
import type { StatusTone } from "@/components/dashboard/status-badge";
import type { WarehouseKind } from "@/types/warehouse";

/** Token tones — readable in both light and dark themes. */
export const WAREHOUSE_KPI_TONES = {
  red: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  amber:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
} as const;

export type WarehouseKpiTone = keyof typeof WAREHOUSE_KPI_TONES;

export const WAREHOUSE_KIND_ICON: Record<WarehouseKind, LucideIcon> = {
  main: Warehouse,
  new_parts: Package,
  used_parts: Cog,
  engines: Boxes,
  other: Boxes,
};

export const STOCK_MOVEMENT_TONE: Record<StockMovementType, StatusTone> = {
  receipt: "approved",
  issue: "out",
  transfer_out: "inTransit",
  transfer_in: "inTransit",
  adjustment: "inventory",
};

export function stockStatusTone(status: StockBalanceStatus): StatusTone {
  if (status === "available") return "approved";
  if (status === "low") return "low";
  return "out";
}

export function stockQtyClass(status: StockBalanceStatus): string {
  if (status === "available") return "text-[var(--am-success-600)]";
  if (status === "low") return "text-[var(--am-blue-700)]";
  return "text-[var(--am-danger-600)]";
}

export const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
