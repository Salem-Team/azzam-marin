/**
 * Shared finance presentation helpers — match Dashboard / directory chrome.
 * Presentation only; no domain logic.
 */

import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Dense operational tables (receipts, balances, reports). */
export const financeTableClass =
  "w-full min-w-[36rem] border-collapse text-start text-[12.5px]";

export const financeTheadClass =
  "bg-[color-mix(in_srgb,var(--am-surface-page)_88%,var(--am-surface-raised))] text-[10.5px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]";

export const financeThClass = "px-3 py-2.5";

export const financeTdClass = "px-3 py-2.5";

/** Nested movement tables inside expanded cashbox/bank rows. */
export const financeNestedTableClass = "w-full text-[12px]";

export const financeNestedTheadClass =
  "bg-[color-mix(in_srgb,var(--am-surface-page)_70%,transparent)] text-[10.5px] font-semibold text-[var(--am-text-secondary)]";

export function FinanceEmptyState({
  message,
  actionHref,
  actionLabel,
  onAction,
}: {
  message: string;
  actionHref?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  let action: ReactNode = null;
  if (actionHref && actionLabel) {
    action = (
      <Link href={actionHref} className="am-btn am-btn--primary mt-3">
        {actionLabel}
      </Link>
    );
  } else if (onAction && actionLabel) {
    action = (
      <button
        type="button"
        className="am-btn am-btn--primary mt-3"
        onClick={onAction}
      >
        {actionLabel}
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <p className="max-w-sm text-[13px] text-[var(--am-text-secondary)]">
        {message}
      </p>
      {action}
    </div>
  );
}

/** Dashboard-aligned finance KPI card (same chrome as DashboardKpiCard). */
export function FinanceKpiCard(props: {
  href: string;
  label: string;
  value: string;
  basis: string;
  icon: ReactNode;
  toneClass: string;
}) {
  return (
    <Link
      href={props.href}
      title={props.basis}
      aria-label={props.label}
      className={cn(
        "group flex h-full min-h-[118px] min-w-0 flex-col justify-between rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-3.5",
        "shadow-[0_6px_18px_color-mix(in_srgb,var(--am-navy-950)_8%,transparent)] outline-none am-transition-colors",
        "hover:border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] hover:shadow-[var(--am-shadow-md)]",
        "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-surface-page)]",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] am-transition-transform group-hover:scale-[1.04]",
            props.toneClass,
          )}
        >
          {props.icon}
        </span>
        <p
          className="min-w-0 flex-1 text-[12px] font-semibold leading-snug text-[var(--am-text-secondary)] [overflow-wrap:anywhere]"
          title={props.label}
        >
          {props.label}
        </p>
      </div>
      <p
        className="am-text-financial mt-2.5 text-[18px] font-bold tracking-tight text-[var(--am-text-primary)] sm:text-[20px]"
        dir="ltr"
      >
        {props.value}
      </p>
      <p className="mt-2 line-clamp-2 text-[11px] font-medium text-[var(--am-text-secondary)]">
        {props.basis}
      </p>
    </Link>
  );
}
