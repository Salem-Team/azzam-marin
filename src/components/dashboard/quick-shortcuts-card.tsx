"use client";

import Link from "next/link";
import { Zap } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import {
  RefBoxIcon,
  RefInvoiceIcon,
  RefReceiptIcon,
  RefTransferIcon,
  RefUserIcon,
  RefUsersIcon,
} from "@/components/icons/reference-dashboard-icons";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

/**
 * Reference quick-action grid:
 * Item · Supplier · Customer / Purchase invoice · Sales invoice · Movement
 * Soft blue rounded-square wells + filled glyphs (client mock).
 */
const SHORTCUTS = [
  {
    id: "item",
    href: "/items",
    labelKey: "shortcut.addItem" as const,
    icon: RefBoxIcon,
  },
  {
    id: "supplier",
    href: "/suppliers",
    labelKey: "shortcut.addSupplier" as const,
    icon: RefUserIcon,
  },
  {
    id: "customer",
    href: "/customers",
    labelKey: "shortcut.addCustomer" as const,
    icon: RefUsersIcon,
  },
  {
    id: "pi",
    href: "/purchase-invoices",
    labelKey: "shortcut.purchaseInvoice" as const,
    icon: RefReceiptIcon,
  },
  {
    id: "invoice",
    href: "/sales-invoices",
    labelKey: "shortcut.salesInvoice" as const,
    icon: RefInvoiceIcon,
  },
  {
    id: "movement",
    href: "/stock-movements",
    labelKey: "shortcut.stockMovement" as const,
    icon: RefTransferIcon,
  },
] as const;

export function QuickShortcutsCard() {
  const { locale } = useLocale();

  return (
    <DashboardCard
      title={td(locale, "shortcut.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="navy"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-2.5"
    >
      <div className="grid h-full grid-cols-3 gap-1.5 sm:gap-2">
        {SHORTCUTS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={cn(
                "group flex min-h-0 flex-col items-center justify-center gap-1 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-1 py-1.5 text-center outline-none am-transition-colors",
                "hover:border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] hover:bg-[var(--am-surface-raised)] hover:shadow-[var(--am-shadow-card)]",
                "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
              )}
            >
              <span
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-[10px] am-transition-colors",
                  "bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-page))] text-[var(--am-blue-700)]",
                  "group-hover:bg-[var(--am-blue-700)] group-hover:text-white",
                )}
              >
                <Icon className="size-[16px]" aria-hidden />
              </span>
              <span className="text-[11px] font-semibold leading-snug text-[var(--am-text-primary)] sm:text-[12px]">
                {td(locale, item.labelKey as DashboardKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </DashboardCard>
  );
}
