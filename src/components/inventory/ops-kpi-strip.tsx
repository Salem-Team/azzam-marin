"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import {
  WAREHOUSE_KPI_TONES,
  type WarehouseKpiTone,
} from "@/lib/warehouses/warehouse-ui";

export interface OpsKpiItem {
  id: string;
  label: string;
  value: string;
  href?: string;
  tone?: "navy" | "blue" | "green" | "amber" | "red";
  Icon?: LucideIcon;
}

const TONE_TO_CHIP: Record<NonNullable<OpsKpiItem["tone"]>, WarehouseKpiTone> =
  {
    navy: "blue",
    blue: "blue",
    green: "green",
    amber: "amber",
    red: "red",
  };

const VALUE_TONE: Record<NonNullable<OpsKpiItem["tone"]>, string> = {
  navy: "text-[var(--am-text-primary)]",
  blue: "text-[var(--am-blue-700)]",
  green: "text-[var(--am-success-600)]",
  amber: "text-[var(--am-warning-600)]",
  red: "text-[var(--am-danger-600)]",
};

export function OpsKpiStrip({
  items,
  columns,
}: {
  items: readonly OpsKpiItem[];
  /** Explicit column count for `data-count` grid rules. */
  columns?: number;
}) {
  const count = columns ?? items.length;

  return (
    <div className="am-kpi-grid" data-count={String(count)} role="list">
      {items.map((kpi) => {
        const tone = kpi.tone ?? "navy";
        const Icon = kpi.Icon;
        const body = (
          <div
            className={cn(
              "flex h-full min-h-[88px] min-w-0 flex-col justify-between rounded-[10px]",
              "border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-3",
              "shadow-[var(--am-shadow-sm)]",
            )}
          >
            <div className="flex items-center gap-2.5">
              {Icon ? (
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-lg",
                    WAREHOUSE_KPI_TONES[TONE_TO_CHIP[tone]],
                  )}
                >
                  <Icon className="size-4 stroke-[1.75]" aria-hidden />
                </span>
              ) : null}
              <p className="min-w-0 flex-1 line-clamp-2 text-[12px] font-medium leading-snug text-[var(--am-text-secondary)]">
                {kpi.label}
              </p>
            </div>
            <p
              className={cn(
                "am-text-financial mt-2 text-[18px] font-bold tracking-tight",
                VALUE_TONE[tone],
              )}
              dir="ltr"
            >
              {kpi.value}
            </p>
          </div>
        );

        return (
          <div key={kpi.id} role="listitem" className="min-w-0">
            {kpi.href ? (
              <Link
                href={kpi.href}
                className="block h-full rounded-[10px] outline-none am-transition-colors hover:[&>div]:border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]"
              >
                {body}
              </Link>
            ) : (
              body
            )}
          </div>
        );
      })}
    </div>
  );
}
