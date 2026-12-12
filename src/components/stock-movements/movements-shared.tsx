"use client";

import type { ComponentType, ReactNode } from "react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsm, type StockMovementsHubKey } from "@/i18n/stock-movements-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import type { StockMovementType } from "@/lib/inventory-stock-store";
import { useLocale } from "@/providers/locale-provider";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export const NUM = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";

/** One colour per ledger movement type (donut + legend). */
export const TYPE_COLORS: Record<StockMovementType, string> = {
  receipt: AM_CHART_PALETTE.positive,
  issue: AM_CHART_PALETTE.primary,
  transfer_out: "var(--am-purple-600)",
  transfer_in: AM_CHART_PALETTE.secondary,
  adjustment: AM_CHART_PALETTE.warning,
};

export function qtyTone(qty: number): string {
  return qty < 0 ? "text-[var(--am-blue-700)]" : qty > 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-text-secondary)]";
}

export function TableCard({ title, icon: Icon, action, children }: { title: string; icon: IconType; action?: ReactNode; children: ReactNode }) {
  return (
    <DashboardCard
      title={title}
      icon={<Icon className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={action}
    >
      {children}
    </DashboardCard>
  );
}

export function ProfileRow({ icon: Icon, label, value, ltr }: { icon: IconType; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value === "" || value == null ? "—" : value}
        </div>
      </div>
    </div>
  );
}

export function Pager({ page, pageCount, total, size, onPage }: { page: number; pageCount: number; total: number; size: number; onPage: (p: number) => void }) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
      <span className="tabular-nums">
        {tsm(locale, "smx.ledger.showing")} {formatCount((page - 1) * size + 1, locale)}–{formatCount(Math.min(page * size, total), locale)}{" "}
        {tsm(locale, "smx.ledger.of")} {formatCount(total, locale)}
      </span>
      <span className="flex items-center gap-1.5">
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {tsm(locale, "smx.ledger.prev")}
        </button>
        <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {page} / {pageCount}
        </span>
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
          {tsm(locale, "smx.ledger.next")}
        </button>
      </span>
    </div>
  );
}

export function Note({ k, className }: { k: StockMovementsHubKey; className?: string }) {
  const { locale } = useLocale();
  return (
    <p
      role="note"
      className={cn(
        "rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]",
        className,
      )}
    >
      {tsm(locale, k)}
    </p>
  );
}
