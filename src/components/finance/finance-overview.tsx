"use client";

import Link from "next/link";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import { formatMoney } from "@/lib/format";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useCustomers } from "@/lib/customers-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  useCashboxes();
  useBankAccounts();
  useCustomers();
  useSuppliers();
  useReceiptsPayments();
  usePurchaseInvoices();
  const kpi = buildFinanceOverviewKpis();

  const cards = [
    { key: "fin.cashUsd" as const, value: formatMoney(kpi.cashUsd, "USD", locale) },
    { key: "fin.cashEgp" as const, value: formatMoney(kpi.cashEgp, "EGP", locale) },
    { key: "fin.bankUsd" as const, value: formatMoney(kpi.bankUsd, "USD", locale) },
    { key: "fin.bankEgp" as const, value: formatMoney(kpi.bankEgp, "EGP", locale) },
    { key: "fin.ar" as const, value: formatMoney(kpi.accountsReceivable, "USD", locale) },
    { key: "fin.ap" as const, value: formatMoney(kpi.accountsPayable, "USD", locale) },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "fin.title")}</h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">{tif(locale, "fin.demoNote")}</p>
        </div>
        <Link href="/purchase-invoices" className="am-btn am-btn--secondary">
          {tif(locale, "pi.title")}
        </Link>
      </div>
      <div className="am-kpi-grid">
        {cards.map((c) => (
          <PageSurface key={c.key} fill={false} className="p-4">
            <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tif(locale, c.key)}</p>
            <p className="mt-2 text-xl font-semibold text-[var(--am-text-primary)]" dir="ltr">{c.value}</p>
          </PageSurface>
        ))}
      </div>
      <p className="text-[12px] text-[var(--am-text-secondary)]">{to(locale, "ops.demoPersist")}</p>
    </PageFrame>
  );
}

export function FinanceOverview() {
  return <Inner />;
}