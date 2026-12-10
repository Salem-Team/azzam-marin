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
    href: "/purchase-orders",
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
      headerTone="navy"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-2"
    >
      {/* Force RTL so tile order matches the client mock regardless of page dir. */}
      <div
        dir="rtl"
        className="grid h-full grid-cols-3 grid-rows-2 gap-1.5 sm:gap-2"
      >
        {SHORTCUTS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={cn(
                "group flex min-h-0 min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_20%,var(--am-border-default))] px-1 py-1.5 text-center outline-none am-transition-colors",
                "bg-[color-mix(in_srgb,var(--am-blue-700)_9%,white)]",
                "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_14%,white)] hover:shadow-[var(--am-shadow-card)]",
                "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
              )}
            >
              <span
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-white am-transition-transform",
                  "bg-[var(--am-blue-700)] shadow-[0_4px_10px_rgba(8,117,225,0.35)]",
                  "group-hover:scale-[1.04] group-hover:bg-[var(--am-action-primary-hover)]",
                )}
              >
                <Icon className="size-[16px] text-white" aria-hidden />
              </span>
              <span className="line-clamp-2 max-w-full px-0.5 text-[10.5px] font-semibold leading-tight text-[var(--am-text-primary)] sm:text-[11.5px]">
                {td(locale, item.labelKey as DashboardKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </DashboardCard>
  );
}
