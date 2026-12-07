"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Warehouse } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageSurface } from "@/components/layout/page-frame";
import { WarehouseActionsMenu } from "@/components/warehouses/warehouse-actions-menu";
import { to, type OpsKey } from "@/i18n/ops";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import type { WarehouseStockSummary } from "@/lib/inventory-overview";
import { warehouseDetailsHref } from "@/lib/record-routes";
import { WAREHOUSE_KIND_ICON } from "@/lib/warehouses/warehouse-ui";
import { useLocale } from "@/providers/locale-provider";
import type { WarehouseRecord } from "@/types/warehouse";

interface WarehouseSummaryCardsProps {
  hydrated: boolean;
  warehouses: readonly WarehouseRecord[];
  stockSummary: Map<string, WarehouseStockSummary>;
  onEdit: (w: WarehouseRecord) => void;
  onToggleStatus: (w: WarehouseRecord) => void;
  onDelete: (w: WarehouseRecord) => void;
}

export function WarehouseSummaryCards({
  hydrated,
  warehouses,
  stockSummary,
  onEdit,
  onToggleStatus,
  onDelete,
}: WarehouseSummaryCardsProps) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const EndChevron = dir === "rtl" ? ChevronLeft : ChevronRight;

  if (!hydrated) {
    return (
      <PageSurface
        fill={false}
        className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]"
      >
        {to(locale, "ops.loading")}
      </PageSurface>
    );
  }

  if (warehouses.length === 0) {
    return (
      <PageSurface
        fill={false}
        className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]"
      >
        {to(locale, "ops.empty")}
      </PageSurface>
    );
  }

  return (
    <div className="am-wh-card-grid">
      {warehouses.map((w) => {
        const summary = stockSummary.get(w.id);
        const KindIcon = WAREHOUSE_KIND_ICON[w.kind] ?? Warehouse;
        return (
          <div key={w.id} className="relative min-w-0">
            <Link
              href={warehouseDetailsHref(w.id)}
              aria-label={locale === "ar" ? w.nameAr : w.nameEn}
              className={cn(
                "group flex h-full w-full min-w-0 flex-col gap-3 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 text-start",
                "shadow-[var(--am-shadow-card)] outline-none am-transition-colors",
                "hover:border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] hover:shadow-[var(--am-shadow-md)]",
                "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2",
              )}
            >
              <div className="flex items-start justify-between gap-2 pe-8">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                    <KindIcon className="size-4 stroke-[1.75]" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="break-words text-[13px] font-semibold leading-snug text-[var(--am-text-primary)]">
                      {locale === "ar" ? w.nameAr : w.nameEn}
                    </p>
                    <p
                      className="mt-0.5 font-mono text-[11px] text-[var(--am-text-secondary)]"
                      dir="ltr"
                    >
                      {w.code}
                    </p>
                  </div>
                </div>
                <EndChevron
                  className="size-4 shrink-0 text-[var(--am-blue-700)] opacity-70 group-hover:opacity-100"
                  aria-hidden
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={to(
                    locale,
                    w.status === "active"
                      ? "ops.status.active"
                      : "ops.status.inactive",
                  )}
                  tone={w.status === "active" ? "approved" : "inventory"}
                />
                <span className="text-[11px] text-[var(--am-text-secondary)]">
                  {to(locale, `warehouses.kind.${w.kind}` as OpsKey)}
                </span>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 border-t border-[var(--am-border-default)] pt-2.5">
                <div>
                  <p className="text-[10.5px] font-medium text-[var(--am-text-secondary)]">
                    {to(locale, "warehouses.qtyUnits")}
                  </p>
                  <p
                    className="am-text-financial text-[15px] font-bold tabular-nums text-[var(--am-text-primary)]"
                    dir="ltr"
                  >
                    {formatCount(summary?.totalQty ?? 0, locale)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-medium text-[var(--am-text-secondary)]">
                    {to(locale, "warehouses.itemUnits")}
                  </p>
                  <p
                    className="am-text-financial text-[15px] font-bold tabular-nums text-[var(--am-text-primary)]"
                    dir="ltr"
                  >
                    {formatCount(summary?.distinctItems ?? 0, locale)}
                  </p>
                </div>
              </div>
            </Link>

            <div className="absolute end-2 top-2 z-[2]">
              <WarehouseActionsMenu
                locale={locale}
                status={w.status}
                onView={() => router.push(warehouseDetailsHref(w.id))}
                onEdit={() => onEdit(w)}
                onToggleStatus={() => onToggleStatus(w)}
                onDelete={() => onDelete(w)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
