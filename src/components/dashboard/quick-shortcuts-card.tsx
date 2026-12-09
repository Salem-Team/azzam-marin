"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  Box,
  FileText,
  Receipt,
  User,
  Users,
  Zap,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

/**
 * Reference quick-action grid (RTL fills top-right first):
 * Item · Supplier · Customer / Purchase invoice · Sales invoice · Movement
 * Purchasing entry point = Purchase Invoice (approved workflow).
 */
const SHORTCUTS = [
  {
    id: "item",
    href: "/items",
    labelKey: "shortcut.addItem" as const,
    icon: Box,
    tone: "blue",
  },
  {
    id: "supplier",
    href: "/suppliers",
    labelKey: "shortcut.addSupplier" as const,
    icon: User,
    tone: "navy",
  },
  {
    id: "customer",
    href: "/customers",
    labelKey: "shortcut.addCustomer" as const,
    icon: Users,
    tone: "green",
  },
  {
    id: "pi",
    href: "/purchase-invoices",
    labelKey: "shortcut.purchaseInvoice" as const,
    icon: Receipt,
    tone: "orange",
  },
  {
    id: "invoice",
    href: "/sales-invoices",
    labelKey: "shortcut.salesInvoice" as const,
    icon: FileText,
    tone: "blue",
  },
  {
    id: "movement",
    href: "/stock-movements",
    labelKey: "shortcut.stockMovement" as const,
    icon: ArrowLeftRight,
    tone: "navy",
  },
] as const;

const TONE: Record<(typeof SHORTCUTS)[number]["tone"], string> = {
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-page))] text-[var(--am-blue-700)] group-hover:bg-[var(--am-blue-700)] group-hover:text-white",
  navy: "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-page))] text-[var(--am-blue-700)] group-hover:bg-[var(--am-navy-900)] group-hover:text-white",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-page))] text-[var(--am-success-600)] group-hover:bg-[var(--am-success-600)] group-hover:text-white",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-page))] text-[var(--am-warning-600)] group-hover:bg-[var(--am-warning-600)] group-hover:text-white",
};

export function QuickShortcutsCard() {
  const { locale } = useLocale();

  return (
    <DashboardCard
      title={td(locale, "shortcut.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="navy"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-3"
    >
      {/* Reference: 3 columns × 2 rows */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        {SHORTCUTS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={cn(
                "group flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-1.5 py-2.5 text-center outline-none am-transition-colors",
                "hover:border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] hover:bg-[var(--am-surface-raised)] hover:shadow-[var(--am-shadow-card)]",
                "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
              )}
            >
              <span
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-full am-transition-colors",
                  TONE[item.tone],
                )}
              >
                <Icon className="size-[16px] stroke-[1.75]" aria-hidden />
              </span>
              <span className="text-[10.5px] font-semibold leading-snug text-[var(--am-text-primary)] sm:text-[11px]">
                {td(locale, item.labelKey as DashboardKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </DashboardCard>
  );
}
