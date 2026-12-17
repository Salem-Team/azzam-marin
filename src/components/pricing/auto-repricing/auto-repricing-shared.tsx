"use client";

"use no memo";

import { ArrowDownRight, ArrowUpRight, Minus, Percent, ShieldAlert, TrendingUp } from "lucide-react";

import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tarh, type AutomaticRepricingKey } from "@/i18n/automatic-repricing-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import type { RulePreviewState } from "@/lib/automatic-repricing-overview";
import {
  previewAutoRepriceDetailed,
  type AutoRepriceLineStatus,
  type AutoRepriceRounding,
  type AutoRepriceRuleExt,
  type AutoRepriceSkipReason,
} from "@/lib/automatic-repricing-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useDemoPersona, permissionsForDemoPersona } from "@/lib/settings/demo-persona-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { AutoRepriceRuleType } from "@/types/pricing";

export {
  EmptyState,
  formatSignedPct,
  formatUnitPrice,
  partyName,
  SegmentedTabs,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/supplier-prices/supplier-prices-shared";

export const TYPE_COLORS: Record<AutoRepriceRuleType, string> = {
  fx_linked: AM_CHART_PALETTE.primary,
  margin_on_cost: "var(--am-navy-800)",
};

export const TYPE_ICONS: Record<AutoRepriceRuleType, typeof TrendingUp> = {
  fx_linked: TrendingUp,
  margin_on_cost: Percent,
};

export function typeLabel(locale: Locale, type: AutoRepriceRuleType): string {
  return tarh(locale, `arh.type.${type}` as AutomaticRepricingKey);
}

export function ruleName(locale: Locale, rule: Pick<AutoRepriceRuleExt, "nameEn" | "nameAr">): string {
  return (locale === "ar" ? rule.nameAr || rule.nameEn : rule.nameEn || rule.nameAr) || "—";
}

export function roundingLabel(locale: Locale, rounding: AutoRepriceRounding): string {
  return tarh(locale, `arh.round.${rounding}` as AutomaticRepricingKey);
}

export function skipReasonLabel(locale: Locale, reason: AutoRepriceSkipReason): string {
  return tarh(locale, `arh.p.skip.${reason}` as AutomaticRepricingKey);
}

export function lineStatusLabel(locale: Locale, status: AutoRepriceLineStatus): string {
  return tarh(locale, `arh.p.status.${status}` as AutomaticRepricingKey);
}

/** Short basis description shown in tables (never reveals item cost). */
export function basisLabel(locale: Locale, rule: AutoRepriceRuleExt): string {
  if (rule.ruleType === "fx_linked") return tarh(locale, rule.currency === "EGP" ? "arh.basis.fx" : "arh.basis.usd");
  return tarh(locale, rule.marginSource === "item" ? "arh.basis.itemMargin" : "arh.basis.margin", { m: rule.marginPct });
}

export function formatFx(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}

/**
 * §29 — bulk price commits need an authorized user. Without server RBAC this is
 * a demo-persona gate (administrator / all, or roles holding `pricing.auto.view`).
 */
export function useRepricingAccess(): { canApply: boolean; canSeeCost: boolean } {
  const persona = useDemoPersona();
  const perms = permissionsForDemoPersona(persona);
  return {
    canApply: perms === null || perms.has("pricing.auto.view"),
    canSeeCost: canViewCostClass("item_cost", persona),
  };
}

/** Non-throwing preview for every rule (read-only). Call inside components subscribed to the pricing stores. */
export function computeRulePreviews(rules: readonly AutoRepriceRuleExt[]): Map<string, RulePreviewState> {
  const map = new Map<string, RulePreviewState>();
  for (const rule of rules) {
    try {
      map.set(rule.id, { ok: true, result: previewAutoRepriceDetailed(rule.id) });
    } catch (error) {
      map.set(rule.id, {
        ok: false,
        error: error instanceof Error && error.message === "list-not-found" ? "list-not-found" : "unknown",
      });
    }
  }
  return map;
}

/* ───────────── Chips & badges ───────────── */

export function RuleTypeChip({ type, className, compact }: { type: AutoRepriceRuleType; className?: string; compact?: boolean }) {
  const { locale } = useLocale();
  const Icon = TYPE_ICONS[type];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white"
        style={{ background: TYPE_COLORS[type] }}
        aria-hidden
      >
        <Icon className="size-3.5" />
      </span>
      {compact ? null : <span className="truncate font-semibold text-[var(--am-text-primary)]">{typeLabel(locale, type)}</span>}
    </span>
  );
}

export function StatusPill({ active, className }: { active: boolean; className?: string }) {
  const { locale } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
        active
          ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
          : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]")} aria-hidden />
      {tarh(locale, active ? "arh.status.active" : "arh.status.inactive")}
    </span>
  );
}

/** Selling-price delta: increases blue, decreases amber, no change muted. */
export function DeltaBadge({ pct, className, size = "sm" }: { pct: number | null; className?: string; size?: "sm" | "md" }) {
  const { locale } = useLocale();
  const dir = pct == null || Math.abs(pct) < 0.005 ? "flat" : pct > 0 ? "up" : "down";
  const Icon = dir === "up" ? ArrowUpRight : dir === "down" ? ArrowDownRight : Minus;
  const tone =
    dir === "up"
      ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
      : dir === "down"
        ? "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
        : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full font-bold tabular-nums",
        size === "md" ? "px-2 py-0.5 text-[12px]" : "px-1.5 py-0.5 text-[11px]",
        tone,
        className,
      )}
      dir="ltr"
    >
      <Icon className={size === "md" ? "size-3.5" : "size-3"} aria-hidden />
      {pct == null ? "—" : `${pct > 0 ? "+" : ""}${pct.toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: Math.abs(pct) < 10 ? 1 : 0 })}%`}
    </span>
  );
}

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
        <span className="font-medium">{tarh(locale, "arh.honesty")}</span>
      </span>
      <span className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {tarh(locale, "arh.actingAs")}:{" "}
        <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span>
        {" · "}
        {activityActorDisplayRole(locale, actor)}
      </span>
    </div>
  );
}

export function bucketLabel(key: string, bucket: "day" | "month", locale: Locale, formatDay: (iso: string) => string): string {
  if (bucket === "day") return formatDay(key);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}
