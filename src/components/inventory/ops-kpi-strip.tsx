"use client";

import Link from "next/link";

import { PageSurface } from "@/components/layout/page-frame";
import { cn } from "@/lib/cn";

export interface OpsKpiItem {
  id: string;
  label: string;
  value: string;
  href?: string;
  tone?: "navy" | "blue" | "green" | "amber" | "red";
}

const TONE: Record<NonNullable<OpsKpiItem["tone"]>, string> = {
  navy: "text-[var(--am-navy-800)]",
  blue: "text-[var(--am-blue-700)]",
  green: "text-[var(--am-success-700)]",
  amber: "text-[var(--am-warning-700)]",
  red: "text-[var(--am-danger-600)]",
};

export function OpsKpiStrip({ items }: { items: readonly OpsKpiItem[] }) {
  return (
    <div className="am-kpi-grid" role="list">
      {items.map((kpi) => {
        const body = (
          <PageSurface
            fill={false}
            className="flex h-full min-h-[76px] min-w-0 flex-col justify-between p-3.5"
          >
            <p className="truncate text-[11.5px] font-medium text-[var(--am-text-secondary)]">
              {kpi.label}
            </p>
            <p
              className={cn(
                "am-text-financial mt-1 text-[18px] font-bold tracking-tight",
                TONE[kpi.tone ?? "navy"],
              )}
              dir="ltr"
            >
              {kpi.value}
            </p>
          </PageSurface>
        );
        return (
          <div key={kpi.id} role="listitem" className="min-w-0">
            {kpi.href ? (
              <Link
                href={kpi.href}
                className="block h-full outline-none am-transition-colors focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]"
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
