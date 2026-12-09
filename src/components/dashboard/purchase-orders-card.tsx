"use client";

import {
  Activity,
  FileText,
  ShoppingCart,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { RecordCardLink } from "@/components/ui/record-row";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { formatEgp, formatIsoDate } from "@/lib/format";
import {
  purchaseInvoiceTotal,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { purchaseInvoiceDetailsHref } from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import type { PurchaseInvoiceStatus } from "@/types/purchase-invoice";
import { useLocale } from "@/providers/locale-provider";

const STATUS_KEY = {
  pending: "po.status.pending",
  approved: "po.status.approved",
  inTransit: "po.status.inTransit",
  delivered: "po.status.delivered",
} as const;

type DashPiStatus = keyof typeof STATUS_KEY;

function mapStatus(status: PurchaseInvoiceStatus): DashPiStatus {
  switch (status) {
    case "posted":
      return "approved";
    case "void":
      return "pending";
    default:
      return "pending";
  }
}

const ROW_META: {
  icon: keyof typeof ROW_ICONS;
  tone: keyof typeof ICON_TONE;
}[] = [
  { icon: "file", tone: "blue" },
  { icon: "warehouse", tone: "green" },
  { icon: "activity", tone: "orange" },
  { icon: "file", tone: "blue" },
];

const ROW_ICONS = {
  file: FileText,
  warehouse: Warehouse,
  activity: Activity,
} as const;

const ICON_TONE = {
  blue: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
} as const;

/** Dashboard purchasing card — primary source is Purchase Invoices (CR-02). */
export function PurchaseOrdersCard() {
  const { locale } = useLocale();
  const invoices = usePurchaseInvoices();
  const rows = [...invoices]
    .filter((inv) => inv.status !== "void")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  return (
    <DashboardCard
      title={td(locale, "shortcut.purchaseInvoice")}
      href="/purchase-invoices"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "shortcut.purchaseInvoice")}`}
      icon={<ShoppingCart className="size-3.5" strokeWidth={2.25} aria-hidden />}
      iconClassName="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
      bodyClassName="flex flex-col p-0"
      className="@container/po"
      action={
        <ViewAllLink
          href="/purchase-invoices"
          label={td(locale, "po.viewAll")}
        />
      }
    >
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "لا توجد فواتير شراء محفوظة بعد"
            : "No saved purchase invoices yet"}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((inv, index) => {
            const meta = ROW_META[index % ROW_META.length]!;
            const Icon = ROW_ICONS[meta.icon];
            const supplier = getSupplierById(inv.supplierId);
            const dashStatus = mapStatus(inv.status);
            const total = purchaseInvoiceTotal(inv);
            return (
              <li key={inv.id}>
                <RecordCardLink
                  href={purchaseInvoiceDetailsHref(inv.id)}
                  label={`${td(locale, "po.openRecord")} ${inv.number}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 px-4 py-3 @[440px]/po:grid-cols-[auto_minmax(0,1fr)_auto_auto] @[440px]/po:gap-x-3"
                >
                  <span
                    className={cn(
                      "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                      ICON_TONE[meta.tone],
                    )}
                  >
                    <Icon className="size-4 stroke-[1.75]" aria-hidden />
                  </span>

                  <div className="min-w-0">
                    <p className="text-[13px] font-bold leading-snug tracking-[-0.01em] text-[var(--am-text-primary)]">
                      {inv.number}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] leading-snug text-[var(--am-text-secondary)]">
                      {supplier
                        ? locale === "ar"
                          ? supplier.nameAr
                          : supplier.nameEn
                        : inv.supplierId}
                    </p>
                  </div>

                  <div className="col-start-2 row-start-2 @[440px]/po:col-start-auto @[440px]/po:row-start-auto @[440px]/po:flex @[440px]/po:min-w-[5.75rem] @[440px]/po:justify-center">
                    <StatusBadge
                      label={td(locale, STATUS_KEY[dashStatus])}
                      tone={dashStatus as StatusTone}
                      className="px-2.5"
                    />
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1 self-start pt-0.5 @[440px]/po:self-center">
                    <p className="whitespace-nowrap text-[12.5px] font-bold tabular-nums leading-snug text-[var(--am-text-primary)]">
                      {inv.currency === "EGP"
                        ? formatEgp(total, locale)
                        : `${total.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")} USD`}
                    </p>
                    <p className="whitespace-nowrap text-[11px] leading-none text-[var(--am-text-secondary)]">
                      {formatIsoDate(inv.invoiceDate, locale)}
                    </p>
                  </div>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}
