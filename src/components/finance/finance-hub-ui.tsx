"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import {
  BookOpenText,
  Scale,
  Repeat,
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  ArrowLeftRight,
  FileText,
  BadgePercent,
  HandCoins,
  Handshake,
  Landmark,
  LayoutDashboard,
  Receipt,
  UserRoundCheck,
  Wallet,
} from "lucide-react";

import { KpiTile, type KpiTone } from "@/components/dashboard/kpi-tile";
import { ModuleBanner } from "@/components/dashboard/module-banner";
import { tfh, type FinanceHubKey } from "@/i18n/finance-hub";
import { cn } from "@/lib/cn";
import type { CurrencyPair } from "@/lib/finance-hub";
import { formatMoney } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

export type Currency = "USD" | "EGP";

/* ─────────────────────────── Formatting ─────────────────────────── */

/** Both currencies side by side, never summed (no silent FX). */
export function formatPair(pair: CurrencyPair, locale: Locale): string {
  const parts: string[] = [];
  if (Math.abs(pair.EGP) > 0.004) parts.push(formatMoney(pair.EGP, "EGP", locale));
  if (Math.abs(pair.USD) > 0.004) parts.push(formatMoney(pair.USD, "USD", locale));
  return parts.length ? parts.join(" · ") : formatMoney(0, "EGP", locale);
}

export function accountName(row: { nameEn: string; nameAr: string }, locale: Locale): string {
  return locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr;
}

export const HUB_TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

export const HUB_TH =
  "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
export const HUB_TD = "px-3 py-2.5";
export const HUB_NUM = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";
export const HUB_THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";
export const HUB_TFOOT_ROW =
  "border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]";

export const HUB_INPUT =
  "am-focus-ring h-9 w-full rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] outline-none";

/* ─────────────────────────── Page shell ─────────────────────────── */

/** Dashboard composition wrapper: wave atmosphere + flowing stacked sections. */
export function FinanceHome({ children }: { children: ReactNode }) {
  return (
    <div className="am-fin-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />
      {children}
    </div>
  );
}

export function FinanceBanner({
  title,
  subtitle,
  icon: Icon,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <ModuleBanner
      title={title}
      subtitle={subtitle}
      eyebrow={eyebrow}
      leading={
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
          <Icon className="size-6 lg:size-7" aria-hidden />
        </span>
      }
      actions={actions}
    />
  );
}

/** Back link rendered inside the banner eyebrow slot. */
export function BannerBackLink({ href, label }: { href: string; label: string }) {
  const { dir } = useLocale();
  const Arrow = dir === "rtl" ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={href}
      className="am-focus-ring inline-flex items-center gap-1 rounded-[6px] text-[11.5px] font-semibold text-white/80 am-transition-colors hover:text-white"
    >
      <Arrow className="size-3.5" aria-hidden />
      {label}
    </Link>
  );
}

export interface HubKpi {
  id: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: KpiTone;
  label: string;
  value: string;
  footer?: ReactNode;
  footerEnd?: ReactNode;
  href?: string;
  valueTone?: KpiTone | "neutral";
}

export function FinanceKpiRow({ tiles }: { tiles: HubKpi[] }) {
  return (
    <div className="am-dash-kpi-overlap relative z-10">
      <div className="am-kpi-grid" data-count={String(tiles.length)} data-compact="true" role="list" aria-label="KPIs">
        {tiles.map(({ id, ...tile }) => (
          <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
            <KpiTile {...tile} title={tile.value} valueTone={tile.valueTone ?? (tile.tone === "purple" ? "neutral" : tile.tone)} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── Section navigation ─────────────────────────── */

const SECTIONS: { href: string; key: FinanceHubKey; icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }> }[] = [
  { href: "/finance", key: "fh.nav.overview", icon: LayoutDashboard },
  { href: "/cashboxes", key: "fh.nav.cashboxes", icon: Wallet },
  { href: "/bank-accounts", key: "fh.nav.banks", icon: Landmark },
  { href: "/receipts-payments", key: "fh.nav.vouchers", icon: Receipt },
  { href: "/expenses", key: "fh.nav.expenses", icon: HandCoins },
  { href: "/settlement-discounts", key: "fh.nav.discounts", icon: BadgePercent },
  { href: "/treasury-vouchers", key: "fh.nav.general", icon: ArrowLeftRight },
  { href: "/cheques", key: "fh.nav.cheques", icon: FileText },
  { href: "/treasury-transfers", key: "fh.nav.transfers", icon: Repeat },
  { href: "/net-worth", key: "fh.nav.netWorth", icon: Scale },
  { href: "/daily-journal", key: "fh.nav.journal", icon: BookOpenText },
  { href: "/customer-balances", key: "fh.nav.customers", icon: UserRoundCheck },
  { href: "/supplier-balances", key: "fh.nav.suppliers", icon: Handshake },
  { href: "/fiscal-years", key: "fh.nav.fiscal", icon: CalendarRange },
];

/** Horizontal finance module navigator (scrolls on narrow screens). */
export function FinanceSectionNav() {
  const { locale } = useLocale();
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label={tfh(locale, "fh.nav.label")}
      className="relative z-[1] -mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex min-w-max items-center gap-1.5">
        {SECTIONS.map(({ href, key, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold am-transition-colors",
                  active
                    ? "border-[var(--am-navy-900)] bg-[var(--am-navy-900)] text-white shadow-[var(--am-shadow-sm)]"
                    : "border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)] hover:text-[var(--am-blue-700)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {tfh(locale, key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ─────────────────────────── Controls ─────────────────────────── */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  tone = "default",
  size = "md",
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (next: T) => void;
  ariaLabel: string;
  tone?: "default" | "onNavy";
  size?: "sm" | "md";
}) {
  const onNavy = tone === "onNavy";
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex shrink-0 items-center rounded-[8px] p-0.5",
        size === "md" ? "h-8" : "h-7",
        onNavy
          ? "border border-white/35 bg-[rgba(3,31,67,0.62)] backdrop-blur-[2px]"
          : "border border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
      )}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => !active && onChange(o.id)}
            className={cn(
              "am-focus-ring h-full rounded-[6px] px-2.5 font-bold am-transition-colors",
              size === "md" ? "text-[12px]" : "text-[11px]",
              onNavy
                ? active
                  ? "bg-white text-[var(--am-navy-900)]"
                  : "text-white/85 hover:text-white"
                : active
                  ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                  : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function CurrencySwitch({
  value,
  onChange,
  tone,
  size,
}: {
  value: Currency;
  onChange: (c: Currency) => void;
  tone?: "default" | "onNavy";
  size?: "sm" | "md";
}) {
  const { locale } = useLocale();
  return (
    <Segmented
      value={value}
      onChange={onChange}
      ariaLabel={tfh(locale, "fh.currency")}
      tone={tone}
      size={size}
      options={[
        { id: "EGP", label: "EGP" },
        { id: "USD", label: "USD" },
      ]}
    />
  );
}

export function HubSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 basis-full sm:basis-auto">
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
      />
    </div>
  );
}

/* ─────────────────────────── Empty / notes ─────────────────────────── */

export function HubEmpty({
  icon: Icon,
  message,
  action,
  compact,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  message: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-2.5 px-4 text-center",
        compact ? "py-6" : "py-10",
      )}
    >
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="max-w-[18rem] text-[12.5px] font-medium text-[var(--am-text-secondary)]">{message}</p>
      {action}
    </div>
  );
}

export function HubNotice({ tone = "warning", children }: { tone?: "warning" | "info"; children: ReactNode }) {
  return (
    <p
      role="status"
      className={cn(
        "relative z-[1] flex items-center gap-2 rounded-[10px] border px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]",
        tone === "warning"
          ? "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))]"
          : "border-[color-mix(in_srgb,var(--am-blue-700)_25%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]",
      )}
    >
      {children}
    </p>
  );
}

/** Tiny signed amount with in/out colouring. */
export function SignedAmount({ value, currency, className }: { value: number; currency: Currency; className?: string }) {
  const { locale } = useLocale();
  return (
    <span
      className={cn(
        "tabular-nums font-semibold",
        value < 0 ? "text-[var(--am-danger-600)]" : value > 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-text-secondary)]",
        className,
      )}
      dir="ltr"
    >
      {value > 0 ? "+" : ""}
      {formatMoney(value, currency, locale)}
    </span>
  );
}

/** Download a CSV built on the client. */
export function downloadCsv(content: string, fileName: string) {
  const blob = new Blob(["﻿" + content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function csvCell(value: string | number | null | undefined): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}
