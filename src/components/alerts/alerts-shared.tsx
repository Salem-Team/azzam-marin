"use client";

import { Banknote, BellRing, Boxes, Container, Receipt, ShieldAlert, Wallet } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsa, type SmartAlertsKey } from "@/i18n/smart-alerts";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { SMART_ALERT_ROLES } from "@/lib/alert-rules-store";
import { cn } from "@/lib/cn";
import { formatCount, formatIsoDate, formatMoney } from "@/lib/format";
import type { SmartAlertFeedRow } from "@/lib/smart-alerts";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type {
  SmartAlertEventAction,
  SmartAlertRoleId,
  SmartAlertRuleRecord,
  SmartAlertSeverity,
  SmartAlertStatus,
  SmartAlertType,
} from "@/types/smart-alert";

export const TYPE_ICON: Record<SmartAlertType, typeof Boxes> = {
  low_stock: Boxes,
  overdue_ar: Wallet,
  due_invoice: Receipt,
  container_arrival: Container,
  cheque_due: Banknote,
};

export const SEVERITY_COLOR: Record<SmartAlertSeverity, string> = {
  critical: AM_CHART_PALETTE.negative,
  warning: AM_CHART_PALETTE.warning,
  info: AM_CHART_PALETTE.primary,
};

export const SEVERITY_ORDER: readonly SmartAlertSeverity[] = ["critical", "warning", "info"];

const SEVERITY_TONE: Record<SmartAlertSeverity, StatusTone> = {
  critical: "out",
  warning: "pending",
  info: "inTransit",
};

const STATUS_TONE: Record<SmartAlertStatus, StatusTone> = {
  open: "pending",
  acknowledged: "inTransit",
  dismissed: "inventory",
  resolved: "approved",
};

/** Soft icon well per severity (token colours, light + dark). */
export const SEVERITY_WELL: Record<SmartAlertSeverity, string> = {
  critical: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  warning: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  info: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
};

export function typeLabel(locale: Locale, type: SmartAlertType, short = false) {
  return tsa(locale, `${short ? "san.typeShort" : "san.type"}.${type}` as SmartAlertsKey);
}

export function severityLabel(locale: Locale, s: SmartAlertSeverity) {
  return tsa(locale, `san.severity.${s}` as SmartAlertsKey);
}

export function statusLabel(locale: Locale, s: SmartAlertStatus | "all") {
  return tsa(locale, `san.status.${s}` as SmartAlertsKey);
}

export function eventLabel(locale: Locale, a: SmartAlertEventAction) {
  return tsa(locale, `san.ev.${a}` as SmartAlertsKey);
}

export function SeverityBadge({ severity, className }: { severity: SmartAlertSeverity; className?: string }) {
  const { locale } = useLocale();
  return <StatusBadge label={severityLabel(locale, severity)} tone={SEVERITY_TONE[severity]} className={className} />;
}

export function AlertStatusBadge({ status, className }: { status: SmartAlertStatus; className?: string }) {
  const { locale } = useLocale();
  return <StatusBadge label={statusLabel(locale, status)} tone={STATUS_TONE[status]} className={className} />;
}

export function AlertTypeIcon({
  type,
  severity,
  size = "md",
  muted,
}: {
  type: SmartAlertType;
  severity: SmartAlertSeverity;
  size?: "sm" | "md" | "lg";
  muted?: boolean;
}) {
  const Icon = TYPE_ICON[type];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        size === "sm" ? "size-7 rounded-[8px]" : size === "lg" ? "size-10 rounded-[11px]" : "size-8 rounded-[9px]",
        muted ? "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]" : SEVERITY_WELL[severity],
      )}
      aria-hidden
    >
      <Icon className={size === "lg" ? "size-5" : size === "sm" ? "size-3.5" : "size-4"} />
    </span>
  );
}

export function alertTitle(locale: Locale, r: Pick<SmartAlertFeedRow, "titleEn" | "titleAr">) {
  return locale === "ar" ? r.titleAr || r.titleEn : r.titleEn || r.titleAr;
}

export function alertBody(locale: Locale, r: Pick<SmartAlertFeedRow, "bodyEn" | "bodyAr">) {
  return locale === "ar" ? r.bodyAr || r.bodyEn : r.bodyEn || r.bodyAr;
}

export function partyName(locale: Locale, r: Pick<SmartAlertFeedRow, "facts">) {
  const { partyEn, partyAr } = r.facts;
  return (locale === "ar" ? partyAr || partyEn : partyEn || partyAr) || "";
}

export function ruleName(locale: Locale, r: Pick<SmartAlertRuleRecord, "nameEn" | "nameAr" | "type">) {
  return (locale === "ar" ? r.nameAr || r.nameEn : r.nameEn || r.nameAr) || typeLabel(locale, r.type);
}

export function roleLabel(locale: Locale, id: SmartAlertRoleId) {
  const r = SMART_ALERT_ROLES.find((x) => x.id === id);
  return r ? (locale === "ar" ? r.ar : r.en) : id;
}

export function audienceLabel(locale: Locale, rule: Pick<SmartAlertRuleRecord, "visibleRoles">) {
  if (rule.visibleRoles.length === 0) return tsa(locale, "san.rules.everyone");
  if (rule.visibleRoles.length <= 2) return rule.visibleRoles.map((r) => roleLabel(locale, r)).join(" · ");
  return `${formatCount(rule.visibleRoles.length, locale)} ${tsa(locale, "san.rules.roles")}`;
}

/** One-line condition text, e.g. "12 days overdue" / "3 on hand · min 10". */
export function conditionLabel(locale: Locale, r: Pick<SmartAlertFeedRow, "type" | "facts">): string {
  const f = r.facts;
  if (r.type === "low_stock") {
    if ((f.onHand ?? 0) <= 0) return tsa(locale, "san.cond.out", { min: formatCount(f.minStock ?? 0, locale) });
    return tsa(locale, "san.cond.onHand", {
      n: formatCount(f.onHand ?? 0, locale),
      min: formatCount(f.minStock ?? 0, locale),
    });
  }
  if (r.type === "container_arrival") {
    if (f.arrivedAt) return tsa(locale, "san.cond.arrived", { date: formatIsoDate(f.arrivedAt, locale) });
    const d = f.daysToDue ?? 0;
    if (d === 0) return tsa(locale, "san.cond.etaToday");
    if (d < 0) return tsa(locale, "san.cond.etaLate", { n: formatCount(-d, locale) });
    return tsa(locale, "san.cond.etaIn", { n: formatCount(d, locale) });
  }
  const d = f.daysToDue ?? 0;
  if (d < 0) return tsa(locale, "san.cond.overdue", { n: formatCount(-d, locale) });
  if (d === 0) return tsa(locale, "san.cond.dueToday");
  return tsa(locale, "san.cond.dueIn", { n: formatCount(d, locale) });
}

export function amountLabel(locale: Locale, r: Pick<SmartAlertFeedRow, "facts">) {
  const { amount, currency } = r.facts;
  if (amount == null) return null;
  if (currency === "USD" || currency === "EGP") return formatMoney(amount, currency, locale);
  return `${formatCount(amount, locale)} ${currency ?? ""}`.trim();
}

/** Compact duration (minutes / hours / days). */
export function formatAge(locale: Locale, fromIso: string, toMs: number) {
  const hours = Math.max(0, (toMs - new Date(fromIso).getTime()) / 3_600_000);
  if (hours < 1) return `${formatCount(Math.max(1, Math.round(hours * 60)), locale)} ${tsa(locale, "san.dur.min")}`;
  if (hours < 48) return `${formatCount(Math.round(hours), locale)} ${tsa(locale, "san.dur.h")}`;
  return `${formatCount(Math.round(hours / 24), locale)} ${tsa(locale, "san.dur.d")}`;
}

/** TA2-SAN-AC-04 — FE-local recalculation; no external push claimed. */
export function AlertsHonestyNote({ className }: { className?: string }) {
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
        <span className="font-medium">{tsa(locale, "san.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tsa(locale, "san.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)} ({tsa(locale, "san.demoSession")})
      </span>
    </div>
  );
}

export const BANNER_MARK = (
  <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
    <BellRing className="size-6 lg:size-7" aria-hidden />
  </span>
);
