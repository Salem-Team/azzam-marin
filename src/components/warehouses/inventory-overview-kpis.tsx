"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  Package,
  PackageX,
  TriangleAlert,
  Warehouse,
} from "lucide-react";

import { to } from "@/i18n/ops";
import { cn } from "@/lib/cn";
import { formatCount, formatMoney } from "@/lib/format";
import {
  WAREHOUSE_KPI_TONES,
  type WarehouseKpiTone,
} from "@/lib/warehouses/warehouse-ui";
import { useLocale } from "@/providers/locale-provider";

export interface InventoryOverviewKpiMetrics {
  activeWarehouses: number;
  catalogItems: number;
  totalQty: number;
  lowStockItems: number;
  outOfStockRows: number;
  negativeRows: number;
  /** EGP estimate when available; null = unavailable. */
  valueEgp: number | null;
  movements: number;
}

interface InventoryOverviewKpisProps {
  metrics: InventoryOverviewKpiMetrics;
}

export function InventoryOverviewKpis({ metrics }: InventoryOverviewKpisProps) {
  const { locale } = useLocale();

  const items: {
    id: string;
    label: string;
    value: string;
    href: string;
    Icon: typeof Warehouse;
    tone: WarehouseKpiTone;
  }[] = [
    {
      id: "wh",
      label: to(locale, "warehouses.kpi.active"),
      value: formatCount(metrics.activeWarehouses, locale),
      href: "/warehouses",
      Icon: Warehouse,
      tone: "red",
    },
    {
      id: "items",
      label: to(locale, "warehouses.kpi.items"),
      value: formatCount(metrics.catalogItems, locale),
      href: "/items",
      Icon: Package,
      tone: "blue",
    },
    {
      id: "qty",
      label: to(locale, "warehouses.kpi.totalQty"),
      value: formatCount(metrics.totalQty, locale),
      href: "/warehouses",
      Icon: Boxes,
      tone: "green",
    },
    {
      id: "low",
      label: to(locale, "warehouses.kpi.lowStock"),
      value: formatCount(metrics.lowStockItems, locale),
      href: "/low-stock",
      Icon: AlertTriangle,
      tone: "amber",
    },
    {
      id: "out",
      label: to(locale, "warehouses.kpi.outOfStock"),
      value: formatCount(metrics.outOfStockRows, locale),
      href: "/reports/inventory",
      Icon: PackageX,
      tone: "amber",
    },
    {
      id: "neg",
      label: to(locale, "warehouses.kpi.negative"),
      value: formatCount(metrics.negativeRows, locale),
      href: "/stock-movements",
      Icon: TriangleAlert,
      tone: "red",
    },
    {
      id: "value",
      label: to(locale, "warehouses.kpi.value"),
      value:
        metrics.valueEgp == null
          ? "—"
          : formatMoney(metrics.valueEgp, "EGP", locale),
      href: "/reports/inventory",
      Icon: Boxes,
      tone: "blue",
    },
    {
      id: "mov",
      label: to(locale, "warehouses.kpi.movements"),
      value: formatCount(metrics.movements, locale),
      href: "/stock-movements",
      Icon: Boxes,
      tone: "green",
    },
  ];

  return (
    <div className="am-kpi-grid" role="list">
      {items.map((kpi) => (
        <div key={kpi.id} role="listitem" className="min-w-0">
          <Link
            href={kpi.href}
            className="am-kpi-tile focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "am-icon-well inline-flex size-9 shrink-0 items-center justify-center rounded-full",
                  WAREHOUSE_KPI_TONES[kpi.tone],
                )}
              >
                <kpi.Icon className="size-[17px]" aria-hidden />
              </span>
              <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--am-text-secondary)]">
                {kpi.label}
              </p>
            </div>
            <p
              className="am-text-financial mt-2 text-[20px] font-extrabold tracking-tight text-[var(--am-text-primary)]"
              dir="ltr"
            >
              {kpi.value}
            </p>
          </Link>
        </div>
      ))}
    </div>
  );
}
