"use client";

import Link from "next/link";
import { Zap } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import {
  RefBoxIcon,
  RefCartIcon,
  RefInvoiceIcon,
  RefTransferIcon,
  RefUserIcon,
  RefUsersIcon,
} from "@/components/icons/reference-dashboard-icons";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

/**
 * Client-reference quick actions (RTL visual order):
 * Top: Item · Supplier · Customer
 * Bottom: Stock movement · Sales invoice · Purchase order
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
    id: "movement",
    href: "/stock-movements",
    labelKey: "shortcut.stockMovement" as const,
    icon: RefTransferIcon,
  },
  {
    id: "invoice",
    href: "/sales-invoices",
    labelKey: "shortcut.salesInvoice" as const,
    icon: RefInvoiceIcon,
  },
  {
    id: "po",
    href: "/purchase-invoices?create=1",
    labelKey: "shortcut.purchaseOrder" as const,
    icon: RefCartIcon,
  },
] as const;

export function QuickShortcutsCard() {
  const { locale } = useLocale();

  return (
    <DashboardCard
      title={td(locale, "shortcut.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {/* Force RTL so tile order matches the client mock regardless of page dir. */}
      <div
        dir="rtl"
        className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5"
      >
        {SHORTCUTS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={cn(
                "group flex min-h-0 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
                "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
                "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
                "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
              )}
            >
              <Icon
                className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8"
                aria-hidden
              />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">
                {td(locale, item.labelKey as DashboardKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </DashboardCard>
  );
}
