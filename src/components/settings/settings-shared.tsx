"use client";

"use no memo";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  BadgeCheck,
  Calculator,
  CircleAlert,
  Eye,
  History,
  Megaphone,
  ShieldCheck,
  ShoppingCart,
  Undo2,
  Warehouse,
  Boxes,
  type LucideIcon,
} from "lucide-react";

import { ActorAvatar, entityLabel } from "@/components/audit/audit-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { NAVIGATION_GROUPS } from "@/config/navigation";
import { tsRole } from "@/i18n/settings";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { activityActorDisplayName } from "@/lib/activity-actor";
import type { ClientActivityEvent } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { auditEntryDetailsHref, auditLogHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { AnnexUserRole } from "@/types/settings";

/* ─────────────────────────── Page shell ─────────────────────────── */

const SETTINGS_GROUP = NAVIGATION_GROUPS.find((g) => g.id === "system-settings")!;

/** Sub-navigation across the seven System Settings leaves (8×43 scope unchanged). */
export function SettingsTabs() {
  const { t } = useLocale();
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label={t(SETTINGS_GROUP.labelKey)} className="-mx-0.5 overflow-x-auto px-0.5 pb-0.5">
      <ul className="flex min-w-max items-center gap-1.5">
        {SETTINGS_GROUP.items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold am-transition-colors",
                  active
                    ? "border-[var(--am-navy-900)] bg-[var(--am-navy-900)] text-white shadow-[var(--am-shadow-sm)]"
                    : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] hover:text-[var(--am-blue-700)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {t(item.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BannerIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="inline-flex size-12 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white">
      <Icon className="size-6" aria-hidden />
    </span>
  );
}

/**
 * Dashboard-style settings page: navy banner, settings tabs, KPI strip
 * overlapping the waves, content, closing honesty note.
 */
export function SettingsPage({
  icon,
  title,
  subtitle,
  actions,
  eyebrow,
  kpis,
  kpiCount,
  honesty,
  children,
  tabs = true,
}: {
  icon: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  kpis: ReactNode;
  kpiCount: number;
  honesty?: string;
  children: ReactNode;
  tabs?: boolean;
}) {
  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />
        <ModuleBanner leading={<BannerIcon icon={icon} />} title={title} subtitle={subtitle} actions={actions} eyebrow={eyebrow} />
        {tabs ? <SettingsTabs /> : null}
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count={kpiCount} data-compact="true">
            {kpis}
          </div>
        </div>
        {children}
        {honesty ? <HonestyNote text={honesty} /> : null}
      </div>
    </PageFrame>
  );
}

export function HonestyNote({ text, className }: { text: string; className?: string }) {
  return (
    <p
      role="note"
      className={cn(
        "flex items-start gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]",
        className,
      )}
    >
      <ShieldCheck className="mt-px size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

/* ─────────────────────────── Roles ─────────────────────────── */

export const ROLE_ICONS: Record<AnnexUserRole, LucideIcon> = {
  admin: ShieldCheck,
  warehouse_manager: Warehouse,
  warehouse_employee: Boxes,
  sales: Megaphone,
  accounts: Calculator,
  purchasing: ShoppingCart,
  readonly: Eye,
};

export const ROLE_COLORS: Record<AnnexUserRole, string> = {
  admin: "var(--am-navy-800)",
  warehouse_manager: AM_CHART_PALETTE.primary,
  warehouse_employee: AM_CHART_PALETTE.secondary,
  sales: AM_CHART_PALETTE.positive,
  accounts: "var(--am-purple-600)",
  purchasing: AM_CHART_PALETTE.warning,
  readonly: AM_CHART_PALETTE.muted,
};

export function roleDuty(locale: Locale, role: AnnexUserRole): string {
  return tsx(locale, `sx.role.${role}.duty` as SettingsHubKey);
}

export function RoleBadge({ role, size = "md" }: { role: AnnexUserRole; size?: "sm" | "md" }) {
  const { locale } = useLocale();
  const Icon = ROLE_ICONS[role];
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border font-bold",
        size === "sm" ? "h-5 px-1.5 text-[10.5px]" : "h-6 px-2 text-[11px]",
      )}
      style={{
        color: ROLE_COLORS[role],
        borderColor: `color-mix(in srgb, ${ROLE_COLORS[role]} 35%, var(--am-border-default))`,
        background: `color-mix(in srgb, ${ROLE_COLORS[role]} 8%, var(--am-surface-raised))`,
      }}
    >
      <Icon className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden />
      <span className="truncate">{tsRole(locale, role)}</span>
    </span>
  );
}

export function StatusPill({ active, labels }: { active: boolean; labels?: [string, string] }) {
  const { locale } = useLocale();
  const [on, off] = labels ?? [tsx(locale, "sx.users.active"), tsx(locale, "sx.users.disabled")];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[11px] font-bold",
        active
          ? "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]"
          : "bg-[color-mix(in_srgb,var(--am-text-muted)_12%,var(--am-surface-raised))] text-[var(--am-text-secondary)]",
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]")} aria-hidden />
      {active ? on : off}
    </span>
  );
}

/* ─────────────────────────── Form pieces ─────────────────────────── */

export const INPUT_CLASS =
  "am-focus-ring h-9 w-full rounded-[8px] border bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] placeholder:text-[var(--am-text-muted)]";

export function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[11px] font-semibold text-[var(--am-danger-600)]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[11px] text-[var(--am-text-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function inputClass(error?: string | null) {
  return cn(INPUT_CLASS, error ? "border-[var(--am-danger-600)]" : "border-[var(--am-border-default)]");
}

/** Numbered section inside a brand dialog. */
export function DialogSection({ n, title, children, aside }: { n: number; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-extrabold text-[var(--am-blue-700)]">
            {n}
          </span>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  disabledReason,
  size = "md",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  /** FE-04: why the switch is disabled (tooltip + accessible description). */
  disabledReason?: string;
  size?: "sm" | "md";
}) {
  const sm = size === "sm";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      title={disabled && disabledReason ? disabledReason : undefined}
      onClick={() => onChange(!checked)}
      className={cn(
        "am-focus-ring relative inline-flex shrink-0 items-center rounded-full am-transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        sm ? "h-5 w-9" : "h-6 w-11",
        checked ? "bg-[var(--am-blue-700)]" : "bg-[var(--am-border-strong)]",
      )}
    >
      <span
        className={cn(
          "absolute rounded-full bg-white shadow transition-[inset-inline-start]",
          sm ? "top-0.5 size-4" : "top-0.5 size-5",
          checked ? (sm ? "start-[1.125rem]" : "start-[1.375rem]") : "start-0.5",
        )}
      />
    </button>
  );
}

/** Sticky save bar for in-page forms — appears only while there are unsaved edits. */
export function SaveBar({
  dirty,
  onSave,
  onDiscard,
  saving,
  saveLabel,
  disabled,
}: {
  dirty: boolean;
  onSave: () => void;
  onDiscard: () => void;
  saving?: boolean;
  saveLabel?: string;
  disabled?: boolean;
}) {
  const { locale } = useLocale();
  if (!dirty) return null;
  return (
    <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-3 py-2 shadow-[var(--am-shadow-lg)] lg:bottom-3">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-text-primary)]">
        <span className="size-2 rounded-full bg-[var(--am-warning-600)]" aria-hidden />
        {tsx(locale, "sx.unsaved")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onDiscard}>
          <Undo2 className="size-3.5" aria-hidden />
          {tsx(locale, "sx.discard")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onSave} disabled={saving || disabled}>
          <BadgeCheck className="size-3.5" aria-hidden />
          {saveLabel ?? tsx(locale, "sx.save")}
        </button>
      </div>
    </div>
  );
}

/** Inline row action — sits above the stretched row link. */
export function RowButton({
  icon: Icon,
  label,
  onClick,
  danger,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-row-ignore
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "am-focus-ring relative z-[2] inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-[6px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-40",
        danger ? "text-[var(--am-danger-600)] hover:border-[var(--am-danger-600)]" : "text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)]",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </button>
  );
}

/* ─────────────────────────── History ─────────────────────────── */

export function eventSummary(e: ClientActivityEvent, locale: Locale) {
  return locale === "ar" ? e.summaryAr || e.summaryEn : e.summaryEn || e.summaryAr;
}

/** Logged changes for a settings area — each row opens its audit entry. */
export function SettingsHistoryCard({
  events,
  title,
  entityType,
  className,
  emptyLabel,
}: {
  events: readonly ClientActivityEvent[];
  title?: string;
  entityType?: string;
  className?: string;
  emptyLabel?: string;
}) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={title ?? tsx(locale, "sx.history")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className={cn("h-full", className)}
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        entityType ? (
          <Link href={auditLogHref({ entityType })} className="am-focus-ring rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tsx(locale, "sx.openAudit")}
          </Link>
        ) : undefined
      }
    >
      {events.length === 0 ? (
        <p className="flex flex-1 items-center justify-center px-4 py-8 text-center text-[12px] text-[var(--am-text-muted)]">
          {emptyLabel ?? tsx(locale, "sx.historyEmpty")}
        </p>
      ) : (
        <ol className="divide-y divide-[var(--am-border-default)]">
          {events.map((e) => {
            const name = activityActorDisplayName(locale, { nameEn: e.actorNameEn, nameAr: e.actorNameAr });
            return (
              <li key={e.id}>
                <Link
                  href={auditEntryDetailsHref(e.id)}
                  className="am-focus-ring flex items-start gap-2.5 px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
                >
                  <ActorAvatar name={name} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[var(--am-text-primary)]" dir="auto">
                      {eventSummary(e, locale)}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--am-text-muted)]">
                      <span className="font-semibold text-[var(--am-text-secondary)]">{name}</span>
                      <span aria-hidden>·</span>
                      <span className="tabular-nums">{formatDateTime(e.createdAt, locale)}</span>
                      {!entityType ? (
                        <>
                          <span aria-hidden>·</span>
                          <span>{entityLabel(e.entityType, locale)}</span>
                        </>
                      ) : null}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}
