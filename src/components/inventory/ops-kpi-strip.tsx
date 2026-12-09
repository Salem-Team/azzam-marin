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
          <div className="am-kpi-tile">
            <div className="flex items-center gap-2.5">
              {Icon ? (
                <span
                  className={cn(
                    "am-icon-well inline-flex size-9 shrink-0 items-center justify-center rounded-full",
                    WAREHOUSE_KPI_TONES[TONE_TO_CHIP[tone]],
                  )}
                >
                  <Icon className="size-[17px]" aria-hidden />
                </span>
              ) : null}
              <p className="min-w-0 flex-1 line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--am-text-secondary)]">
                {kpi.label}
              </p>
            </div>
            <p
              className={cn(
                "am-text-financial mt-2 text-[20px] font-extrabold tracking-tight",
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
                className="block h-full rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]"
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
