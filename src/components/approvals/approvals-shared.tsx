"use client";

import type { ReactNode } from "react";
import { CircleAlert, ShieldAlert } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tap, type ApprovalsKey } from "@/i18n/approvals";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { APPROVAL_OPERATION_META, type ApprovalStatusGroup } from "@/lib/approvals-store";
import { cn } from "@/lib/cn";
import { formatCount, formatEgp, formatShare } from "@/lib/format";
import {
  fiscalYearDetailsHref,
  partnerDetailsHref,
  purchaseInvoiceDetailsHref,
  salesInvoiceDetailsHref,
} from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type {
  ApprovalOperationType,
  ApprovalRequestRecord,
  ApprovalRequestStatus,
  ApprovalRuleRecord,
} from "@/types/approval-workflow";

export const TH =
  "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
export const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";
export const FIELD_CLASS =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

export function opLabel(locale: Locale, op: ApprovalOperationType): string {
  return tap(locale, `apw.op.${op}` as ApprovalsKey);
}

export function statusLabel(locale: Locale, status: ApprovalRequestStatus): string {
  return tap(locale, `apw.status.${status}` as ApprovalsKey);
}

export function statusTone(status: ApprovalRequestStatus): StatusTone {
  switch (status) {
    case "approved":
      return "approved";
    case "rejected":
      return "out";
    case "pending_approval":
    case "resubmitted":
      return "pending";
    case "returned_for_modification":
      return "inTransit";
    default:
      return "inventory";
  }
}

export const GROUP_COLORS: Record<ApprovalStatusGroup, string> = {
  pending: AM_CHART_PALETTE.warning,
  approved: AM_CHART_PALETTE.positive,
  rejected: AM_CHART_PALETTE.negative,
  returned: AM_CHART_PALETTE.primary,
  draft: AM_CHART_PALETTE.benchmark,
  cancelled: AM_CHART_PALETTE.muted,
};

export function ApprovalStatusBadge({ status, className }: { status: ApprovalRequestStatus; className?: string }) {
  const { locale } = useLocale();
  return <StatusBadge label={statusLabel(locale, status)} tone={statusTone(status)} className={className} />;
}

/** Format a value in the operation's threshold unit. */
export function formatOpValue(locale: Locale, op: ApprovalOperationType, value: number | null | undefined): string {
  if (value == null) return "—";
  const unit = APPROVAL_OPERATION_META[op]?.unit ?? "none";
  if (unit === "percent") return formatShare(value, locale);
  if (unit === "egp") return formatEgp(value, locale);
  if (unit === "qty") return `${formatCount(value, locale)} ${tap(locale, "apw.unit.qty")}`;
  return formatCount(value, locale);
}

export function ruleThresholdLabel(locale: Locale, rule: Pick<ApprovalRuleRecord, "operationType" | "threshold">) {
  return rule.threshold == null ? tap(locale, "apw.rules.any") : `≥ ${formatOpValue(locale, rule.operationType, rule.threshold)}`;
}

export function roleName(locale: Locale, r: { roleEn?: string; roleAr?: string; requiredRoleEn?: string; requiredRoleAr?: string }) {
  const en = r.roleEn ?? r.requiredRoleEn ?? "";
  const ar = r.roleAr ?? r.requiredRoleAr ?? "";
  return locale === "ar" ? ar || en : en || ar;
}

export function personName(locale: Locale, en?: string | null, ar?: string | null) {
  return (locale === "ar" ? ar || en : en || ar) || "—";
}

/** Compact duration (minutes / hours / days). */
export function formatDuration(locale: Locale, hours: number | null | undefined): string {
  if (hours == null) return "—";
  if (hours < 1) return `${formatCount(Math.max(1, Math.round(hours * 60)), locale)} ${tap(locale, "apw.dur.min")}`;
  if (hours < 48) {
    const h = Math.round(hours * 10) / 10;
    return `${h.toLocaleString(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1 })} ${tap(locale, "apw.dur.h")}`;
  }
  return `${formatCount(Math.round(hours / 24), locale)} ${tap(locale, "apw.dur.d")}`;
}

/** Record page of the transaction behind a request, when one exists. */
export function relatedTransactionHref(r: Pick<ApprovalRequestRecord, "entityType" | "entityId">): string | null {
  switch (r.entityType) {
    case "sales-invoice":
      return salesInvoiceDetailsHref(r.entityId);
    case "purchase-invoice":
      return purchaseInvoiceDetailsHref(r.entityId);
    case "fiscal-year":
    case "fiscal_year":
      return fiscalYearDetailsHref(r.entityId);
    case "partner":
      return partnerDetailsHref(r.entityId);
    default:
      return null;
  }
}

export function transactionRef(r: Pick<ApprovalRequestRecord, "relatedTransactionId" | "entityId">) {
  return r.relatedTransactionId || r.entityId;
}

export function requestCode(id: string) {
  return id.toUpperCase();
}

/** TA2-APW-04 / AC-04 — visible FE-local vs server-enforced label. */
export function HonestyNote({ className }: { className?: string }) {
  const { locale } = useLocale();
  const actor = currentActivityActor();
  return (
    <div
      role="note"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12px] text-[var(--am-text-primary)]",
        className,
      )}
    >
      <span className="flex min-w-[min(100%,20rem)] flex-1 items-start gap-2">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
        <span className="font-medium">{tap(locale, "apw.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tap(locale, "apw.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)} ({tap(locale, "apw.demoSession")})
      </span>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof CircleAlert;
  label: string;
  children?: ReactNode;
}) {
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
  const { locale } = useLocale();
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
              {formatCount(o.count, locale)}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
