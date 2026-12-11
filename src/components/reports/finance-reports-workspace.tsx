"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import {
  FinanceEmptyState,
  financeTableClass,
  financeTdClass,
  financeThClass,
  financeTheadClass,
} from "@/components/finance/finance-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { buildReportDocumentFromCsv } from "@/lib/report-document-export";
import { listApAgingRows, buildSupplierDerivedStatement } from "@/lib/accounts-payable";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import {
  buildCustomerDerivedStatement,
  listArAgingRows,
} from "@/lib/customer-ar";
import { useCustomers } from "@/lib/customers-store";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import {
  aggregateCashFlowByPeriod,
  buildCashFlowStatement,
  exportCashFlowCsv,
  type CashFlowGranularity,
} from "@/lib/cash-flow-statement";
import {
  exportAgingCsv,
  exportCustomerStatementCsv,
  exportSupplierStatementCsv,
  exportTreasuryMovementsCsv,
  listBankMovementRows,
  listCashMovementRows,
  type FinanceReportTab,
} from "@/lib/finance-reports";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { formatDateTime, formatIsoDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  customerDetailsHref,
  purchaseInvoiceDetailsHref,
  salesInvoicesHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

const TABS: FinanceReportTab[] = [
  "snapshot",
  "cash-flow",
  "cash-movement",
  "bank-movement",
  "ar-aging",
  "ap-aging",
  "customer-statement",
  "supplier-statement",
];

function tabLabel(
  locale: "en" | "ar",
  tab: FinanceReportTab,
): string {
  const map: Record<FinanceReportTab, Parameters<typeof tif>[1]> = {
    snapshot: "rpt.fin.tab.snapshot",
    "cash-flow": "rpt.fin.tab.cashFlow",
    "cash-movement": "rpt.fin.tab.cash",
    "bank-movement": "rpt.fin.tab.bank",
    "ar-aging": "rpt.fin.tab.arAging",
    "ap-aging": "rpt.fin.tab.apAging",
    "customer-statement": "rpt.fin.tab.custStmt",
    "supplier-statement": "rpt.fin.tab.suppStmt",
  };
  return tif(locale, map[tab]);
}

function bucketLabel(bucket: string, locale: "en" | "ar"): string {
  return agingBucketLabel(bucket, locale);
}

function ReportsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const purchaseInvoices = usePurchaseInvoices();
  const salesInvoices = useSalesInvoices();
  const salesReturns = useSalesReturns();
  const customers = useCustomers();
  const suppliers = useSuppliers();

  const [tab, setTab] = useState<FinanceReportTab>("snapshot");
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  const [agingAsOf, setAgingAsOf] = useState(() => todayIsoDate());
  const [customerId, setCustomerId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [cfGranularity, setCfGranularity] =
    useState<CashFlowGranularity>("monthly");

  const kpis = useMemo(() => {
    void cashboxes;
    void banks;
    void vouchers;
    void purchaseInvoices;
    void salesInvoices;
    void salesReturns;
    void customers;
    void suppliers;
    return mounted
      ? buildFinanceOverviewKpis()
      : {
          cashUsd: 0,
          cashEgp: 0,
          bankUsd: 0,
          bankEgp: 0,
          accountsReceivableUsd: 0,
          accountsReceivableEgp: 0,
          accountsPayableUsd: 0,
          accountsPayableEgp: 0,
          accountsReceivable: 0,
          accountsPayable: 0,
        };
  }, [
    mounted,
    cashboxes,
    banks,
    vouchers,
    purchaseInvoices,
    salesInvoices,
    salesReturns,
    customers,
    suppliers,
  ]);
  const cashRows = useMemo(() => {
    void cashboxes;
    void vouchers;
    return mounted ? listCashMovementRows(period) : [];
  }, [mounted, period, cashboxes, vouchers]);
  const bankRows = useMemo(() => {
    void banks;
    void vouchers;
    return mounted ? listBankMovementRows(period) : [];
  }, [mounted, period, banks, vouchers]);
  const cashFlow = useMemo(() => {
    void cashboxes;
    void banks;
    void vouchers;
    return mounted
      ? buildCashFlowStatement(period)
      : { period, lines: [], byCurrency: [] };
  }, [mounted, period, cashboxes, banks, vouchers]);
  const cfPeriodUsd = useMemo(
    () => aggregateCashFlowByPeriod(cashFlow, cfGranularity, "USD"),
    [cashFlow, cfGranularity],
  );
  const cfPeriodEgp = useMemo(
    () => aggregateCashFlowByPeriod(cashFlow, cfGranularity, "EGP"),
    [cashFlow, cfGranularity],
  );
  const arAging = useMemo(() => {
    void salesInvoices;
    void salesReturns;
    void vouchers;
    void customers;
    return mounted ? listArAgingRows(agingAsOf) : [];
  }, [mounted, agingAsOf, salesInvoices, salesReturns, vouchers, customers]);
  const apAging = useMemo(() => {
    void purchaseInvoices;
    void vouchers;
    void suppliers;
    return mounted ? listApAgingRows(agingAsOf) : [];
  }, [mounted, agingAsOf, purchaseInvoices, vouchers, suppliers]);
  const customerLines = useMemo(() => {
    void salesInvoices;
    void salesReturns;
    void vouchers;
    return mounted && customerId
      ? buildCustomerDerivedStatement(customerId)
      : [];
  }, [mounted, customerId, salesInvoices, salesReturns, vouchers]);
  const supplierLines = useMemo(() => {
    void purchaseInvoices;
    void vouchers;
    return mounted && supplierId
      ? buildSupplierDerivedStatement(supplierId)
      : [];
  }, [mounted, supplierId, purchaseInvoices, vouchers]);

  const inputClass =
    "am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1.5 text-[12.5px]";

  function buildFinanceExportCsv(): { csv: string; name: string } | null {
    if (tab === "cash-flow") {
      return { csv: exportCashFlowCsv(cashFlow), name: "cash-flow.csv" };
    }
    if (tab === "cash-movement") {
      return {
        csv: exportTreasuryMovementsCsv(cashRows),
        name: "cash-movement.csv",
      };
    }
    if (tab === "bank-movement") {
      return {
        csv: exportTreasuryMovementsCsv(bankRows),
        name: "bank-movement.csv",
      };
    }
    if (tab === "ar-aging") {
      return { csv: exportAgingCsv("ar", agingAsOf), name: "ar-aging.csv" };
    }
    if (tab === "ap-aging") {
      return { csv: exportAgingCsv("ap", agingAsOf), name: "ap-aging.csv" };
    }
    if (tab === "customer-statement" && customerId) {
      return {
        csv: exportCustomerStatementCsv(customerId),
        name: `customer-statement-${customerId}.csv`,
      };
    }
    if (tab === "supplier-statement" && supplierId) {
      return {
        csv: exportSupplierStatementCsv(supplierId),
        name: `supplier-statement-${supplierId}.csv`,
      };
    }
    if (tab === "snapshot") {
      const header = "metric,value";
      const body = [
        `cashUsd,${kpis.cashUsd}`,
        `cashEgp,${kpis.cashEgp}`,
        `bankUsd,${kpis.bankUsd}`,
        `bankEgp,${kpis.bankEgp}`,
        `arUsd,${kpis.accountsReceivableUsd}`,
        `arEgp,${kpis.accountsReceivableEgp}`,
        `apUsd,${kpis.accountsPayableUsd}`,
        `apEgp,${kpis.accountsPayableEgp}`,
      ].join("\n");
      return { csv: `${header}\n${body}`, name: "finance-snapshot.csv" };
    }
    return null;
  }

  function buildExportModel() {
    const payload = buildFinanceExportCsv();
    if (!payload) {
      toast.push(tif(locale, "rpt.fin.selectParty"), "error");
      return null;
    }
    return buildReportDocumentFromCsv({
      locale,
      title: tif(locale, "rpt.fin.title"),
      csv: payload.csv,
      fileStem: payload.name.replace(/\.csv$/i, ""),
    });
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "rpt.fin.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "cash-flow" ||
          tab === "cash-movement" ||
          tab === "bank-movement" ? (
            <DateRangeFilter value={period} onChange={setPeriod} />
          ) : null}
          <DocumentExportMenu getModel={() => buildExportModel()} />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={cn(
              "am-focus-ring rounded-[var(--am-radius-md)] px-3 py-1.5 text-[12px] font-semibold",
              tab === t
                ? "bg-[var(--am-blue-600)] text-white"
                : "border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)]",
            )}
            onClick={() => setTab(t)}
          >
            {tabLabel(locale, t)}
          </button>
        ))}
      </div>

      {tab === "cash-flow" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.fin.cf.note")}
          </p>
          <div className="am-kpi-grid">
            {cashFlow.byCurrency.map((c) => (
              <PageSurface key={c.currency} fill={false} className="p-4">
                <p className="text-[12px] font-semibold" dir="ltr">
                  {c.currency}
                </p>
                <dl className="mt-2 space-y-1 text-[12.5px]">
                  <div className="flex justify-between gap-2">
                    <dt>{tif(locale, "rpt.fin.cf.opening")}</dt>
                    <dd className="font-mono" dir="ltr">
                      {formatMoney(c.opening, c.currency, locale)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{tif(locale, "rpt.fin.cf.inflows")}</dt>
                    <dd className="font-mono" dir="ltr">
                      {formatMoney(c.inflows, c.currency, locale)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{tif(locale, "rpt.fin.cf.outflows")}</dt>
                    <dd className="font-mono" dir="ltr">
                      {formatMoney(c.outflows, c.currency, locale)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{tif(locale, "rpt.fin.cf.closing")}</dt>
                    <dd className="font-mono font-bold" dir="ltr">
                      {formatMoney(c.closing, c.currency, locale)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 text-[var(--am-text-secondary)]">
                    <dt>{tif(locale, "rpt.fin.cf.transfers")}</dt>
                    <dd className="font-mono" dir="ltr">
                      +{formatMoney(c.transferIn, c.currency, locale)} / −
                      {formatMoney(c.transferOut, c.currency, locale)}
                    </dd>
                  </div>
                </dl>
              </PageSurface>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[var(--am-text-secondary)]">
              {tif(locale, "rpt.fin.cf.granularity")}
            </span>
            {(["daily", "monthly", "annual"] as const).map((g) => (
              <button
                key={g}
                type="button"
                className={cn(
                  "am-btn am-btn--secondary text-[12px]",
                  cfGranularity === g && "am-btn--primary",
                )}
                onClick={() => setCfGranularity(g)}
              >
                {tif(
                  locale,
                  g === "daily"
                    ? "rpt.pfd.daily"
                    : g === "monthly"
                      ? "rpt.pfd.monthly"
                      : "rpt.pfd.annual",
                )}
              </button>
            ))}
          </div>
          {(cfPeriodUsd.length > 0 || cfPeriodEgp.length > 0) ? (
            <PageSurface fill={false} className="overflow-x-auto">
              <table className={financeTableClass}>
                <thead className={financeTheadClass}>
                  <tr>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.pfd.col.period")}
                    </th>
                    <th className={financeThClass}>USD</th>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.fin.cf.periodIn")}
                    </th>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.fin.cf.periodOut")}
                    </th>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.fin.cf.periodNet")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cfPeriodUsd.map((b) => (
                    <tr key={`usd-${b.key}`}>
                      <td className={financeTdClass} dir="ltr">
                        {b.key}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        USD
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(b.inflows, "USD", locale)}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(b.outflows, "USD", locale)}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(b.net, "USD", locale)}
                      </td>
                    </tr>
                  ))}
                  {cfPeriodEgp.map((b) => (
                    <tr key={`egp-${b.key}`}>
                      <td className={financeTdClass} dir="ltr">
                        {b.key}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        EGP
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(b.inflows, "EGP", locale)}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(b.outflows, "EGP", locale)}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(b.net, "EGP", locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PageSurface>
          ) : null}
          <PageSurface fill={false} className="overflow-x-auto">
            {cashFlow.lines.length === 0 ? (
              <FinanceEmptyState message={tif(locale, "rpt.fin.cf.empty")} />
            ) : (
              <table className={financeTableClass}>
                <thead className={financeTheadClass}>
                  <tr>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.profit.col.date")}
                    </th>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.fin.col.account")}
                    </th>
                    <th className={financeThClass}>Bucket</th>
                    <th className={financeThClass}>
                      {tif(locale, "rpt.fin.col.debit")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cashFlow.lines.slice(0, 200).map((l, i) => (
                    <tr key={`${l.referenceId}-${l.at}-${i}`}>
                      <td className={financeTdClass} dir="ltr">
                        {formatDateTime(l.at, locale)}
                      </td>
                      <td className={financeTdClass}>
                        <span className="font-mono" dir="ltr">
                          {l.accountCode}
                        </span>
                      </td>
                      <td className={financeTdClass}>{l.bucket}</td>
                      <td className={financeTdClass} dir="ltr">
                        {formatMoney(l.amount, l.currency, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </PageSurface>
        </div>
      ) : null}

      {tab === "snapshot" ? (
        <div className="am-kpi-grid">
          {(
            [
              { key: "fin.cashUsd" as const, value: kpis.cashUsd, currency: "USD" as const },
              { key: "fin.cashEgp" as const, value: kpis.cashEgp, currency: "EGP" as const },
              { key: "fin.bankUsd" as const, value: kpis.bankUsd, currency: "USD" as const },
              { key: "fin.bankEgp" as const, value: kpis.bankEgp, currency: "EGP" as const },
              {
                key: "fin.ar" as const,
                value: [
                  formatMoney(kpis.accountsReceivableUsd, "USD", locale),
                  kpis.accountsReceivableEgp > 0
                    ? formatMoney(kpis.accountsReceivableEgp, "EGP", locale)
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · "),
              },
              {
                key: "fin.ap" as const,
                value: [
                  formatMoney(kpis.accountsPayableUsd, "USD", locale),
                  kpis.accountsPayableEgp > 0
                    ? formatMoney(kpis.accountsPayableEgp, "EGP", locale)
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · "),
              },
            ] as const
          ).map((c) => (
            <div
              key={c.key}
              className="am-kpi-tile min-h-[96px]"
            >
              <p className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                {tif(locale, c.key)}
              </p>
              <p
                className="am-text-financial mt-2 text-[18px] font-bold tracking-tight text-[var(--am-text-primary)] sm:text-[20px]"
                dir="ltr"
              >
                {"currency" in c && typeof c.value === "number"
                  ? formatMoney(c.value, c.currency, locale)
                  : String(c.value)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "cash-movement" || tab === "bank-movement" ? (
        <PageSurface fill={false}>
          {(tab === "cash-movement" ? cashRows : bankRows).length === 0 ? (
            <FinanceEmptyState message={tif(locale, "rpt.fin.noLines")} />
          ) : (
            <div className="am-table-scroll">
              <table className={financeTableClass}>
                <thead className={financeTheadClass}>
                  <tr>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "rpt.fin.col.account")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "cb.col.when")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "cb.col.ref")}
                    </th>
                    <th className={`${financeThClass} text-end`}>
                      {tif(locale, "cb.col.amount")}
                    </th>
                    <th className={`${financeThClass} text-end`}>
                      {tif(locale, "cb.col.balanceAfter")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(tab === "cash-movement" ? cashRows : bankRows).map((r) => (
                    <tr
                      key={`${r.accountId}-${r.movement.id}`}
                      className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                    >
                      <td className={`${financeTdClass} font-mono`} dir="ltr">
                        {r.accountCode}
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatDateTime(r.movement.at, locale)}
                      </td>
                      <td className={`${financeTdClass} font-mono text-[11px]`} dir="ltr">
                        {r.movement.referenceType === "receipt-payment" &&
                        r.movement.referenceId ? (
                          <Link
                            href={`/receipts-payments?rp=${encodeURIComponent(r.movement.referenceId)}`}
                            className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                          >
                            {r.movement.referenceId}
                          </Link>
                        ) : (
                          r.movement.referenceId || "—"
                        )}
                      </td>
                      <td
                        className={`${financeTdClass} am-text-financial text-end tabular-nums ${
                          r.movement.amount < 0
                            ? "text-[var(--am-danger-600)]"
                            : "text-[var(--am-success-600)]"
                        }`}
                        dir="ltr"
                      >
                        {formatMoney(r.movement.amount, r.currency, locale)}
                      </td>
                      <td className={`${financeTdClass} am-text-financial text-end tabular-nums`} dir="ltr">
                        {formatMoney(
                          r.movement.balanceAfter,
                          r.currency,
                          locale,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageSurface>
      ) : null}

      {tab === "ar-aging" || tab === "ap-aging" ? (
        <label className="flex items-center gap-2 text-[12px]">
          <span className="text-[var(--am-text-secondary)]">
            {tif(locale, "pi.due")}
          </span>
          <input
            type="date"
            className={inputClass}
            value={agingAsOf}
            onChange={(e) => setAgingAsOf(e.target.value || todayIsoDate())}
            dir="ltr"
          />
        </label>
      ) : null}

      {tab === "ar-aging" ? (
        <PageSurface fill={false}>
          {arAging.length === 0 ? (
            <FinanceEmptyState message={tif(locale, "rpt.fin.noLines")} />
          ) : (
            <div className="am-table-scroll">
              <table className={financeTableClass}>
                <thead className={financeTheadClass}>
                  <tr>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "ar.col.invoice")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "ar.col.customer")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "ar.col.date")}
                    </th>
                    <th className={`${financeThClass} text-end`}>
                      {tif(locale, "ar.col.outstanding")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "ar.col.bucket")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {arAging.map((row) => (
                    <tr
                      key={row.invoiceId}
                      className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                    >
                      <td className={`${financeTdClass} font-mono`} dir="ltr">
                        <Link
                          href={salesInvoicesHref({ highlight: row.invoiceId })}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {row.invoiceNumber}
                        </Link>
                      </td>
                      <td className={financeTdClass}>
                        <Link
                          href={customerDetailsHref(row.customerId)}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {locale === "ar"
                            ? row.customerNameAr
                            : row.customerNameEn}
                        </Link>
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatIsoDate(row.invoiceDate, locale)}
                      </td>
                      <td className={`${financeThClass} text-end`} dir="ltr">
                        {formatMoney(
                          row.outstandingAmount,
                          row.currency,
                          locale,
                        )}
                      </td>
                      <td className={financeTdClass}>
                        {bucketLabel(row.bucket, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageSurface>
      ) : null}

      {tab === "ap-aging" ? (
        <PageSurface fill={false}>
          {apAging.length === 0 ? (
            <FinanceEmptyState message={tif(locale, "rpt.fin.noLines")} />
          ) : (
            <div className="am-table-scroll">
              <table className={financeTableClass}>
                <thead className={financeTheadClass}>
                  <tr>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "ar.col.invoice")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "bal.name")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "pi.due")}
                    </th>
                    <th className={`${financeThClass} text-end`}>
                      {tif(locale, "ar.col.outstanding")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "ar.col.bucket")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {apAging.map((row) => (
                    <tr
                      key={row.invoiceId}
                      className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                    >
                      <td className={`${financeTdClass} font-mono`} dir="ltr">
                        <Link
                          href={purchaseInvoiceDetailsHref(row.invoiceId)}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {row.invoiceNumber}
                        </Link>
                      </td>
                      <td className={financeTdClass}>
                        <Link
                          href={supplierDetailsHref(row.supplierId)}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {locale === "ar"
                            ? row.supplierNameAr
                            : row.supplierNameEn}
                        </Link>
                      </td>
                      <td className={financeTdClass} dir="ltr">
                        {formatIsoDate(row.dueDate, locale)}
                      </td>
                      <td className={`${financeThClass} text-end`} dir="ltr">
                        {formatMoney(
                          row.outstandingAmount,
                          row.currency,
                          locale,
                        )}
                      </td>
                      <td className={financeTdClass}>
                        {bucketLabel(row.bucket, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageSurface>
      ) : null}

      {tab === "customer-statement" ? (
        <>
          <SearchableEntitySelect
            className={inputClass}
            label={tif(locale, "rpt.fin.selectParty")}
            value={customerId}
            options={[
              { id: "", label: tif(locale, "rpt.fin.selectParty") },
              ...customers.map((c) => ({
                id: c.id,
                label: `${c.code} — ${locale === "ar" ? c.nameAr : c.nameEn}`,
                secondary: c.code,
                keywords: `${c.code} ${c.nameEn} ${c.nameAr}`,
              })),
            ]}
            onChange={setCustomerId}
            searchPlaceholder={
              locale === "ar" ? "بحث عن عميل…" : "Search customer…"
            }
          />
          <PageSurface fill={false}>
            {!customerId || customerLines.length === 0 ? (
              <FinanceEmptyState message={tif(locale, "rpt.fin.noLines")} />
            ) : (
              <div className="am-table-scroll">
                <table className={financeTableClass}>
                  <thead className={financeTheadClass}>
                    <tr>
                      <th className={`${financeThClass} text-start`}>
                        {tif(locale, "rp.date")}
                      </th>
                      <th className={`${financeThClass} text-start`}>
                        {tif(locale, "rpt.fin.col.label")}
                      </th>
                      <th className={`${financeThClass} text-end`}>
                        {tif(locale, "rpt.fin.col.debit")}
                      </th>
                      <th className={`${financeThClass} text-end`}>
                        {tif(locale, "rpt.fin.col.credit")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerLines.map((l) => (
                      <tr
                        key={l.id}
                        className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                      >
                        <td className={financeTdClass} dir="ltr">
                          {formatIsoDate(l.date, locale)}
                        </td>
                        <td className={financeTdClass}>
                          {l.href ? (
                            <Link
                              href={l.href}
                              className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                            >
                              {locale === "ar" ? l.labelAr : l.labelEn}
                            </Link>
                          ) : locale === "ar" ? (
                            l.labelAr
                          ) : (
                            l.labelEn
                          )}
                        </td>
                        <td className={`${financeThClass} text-end`} dir="ltr">
                          {l.debit
                            ? formatMoney(l.debit, l.currency, locale)
                            : "—"}
                        </td>
                        <td className={`${financeThClass} text-end`} dir="ltr">
                          {l.credit
                            ? formatMoney(l.credit, l.currency, locale)
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PageSurface>
        </>
      ) : null}

      {tab === "supplier-statement" ? (
        <>
          <SearchableEntitySelect
            className={inputClass}
            label={tif(locale, "rpt.fin.selectParty")}
            value={supplierId}
            options={[
              { id: "", label: tif(locale, "rpt.fin.selectParty") },
              ...suppliers.map((s) => ({
                id: s.id,
                label: `${s.code} — ${locale === "ar" ? s.nameAr : s.nameEn}`,
                secondary: s.code,
                keywords: `${s.code} ${s.nameEn} ${s.nameAr}`,
              })),
            ]}
            onChange={setSupplierId}
            searchPlaceholder={
              locale === "ar" ? "بحث عن مورد…" : "Search supplier…"
            }
          />
          <PageSurface fill={false}>
            {!supplierId || supplierLines.length === 0 ? (
              <FinanceEmptyState message={tif(locale, "rpt.fin.noLines")} />
            ) : (
              <div className="am-table-scroll">
                <table className={financeTableClass}>
                  <thead className={financeTheadClass}>
                    <tr>
                      <th className={`${financeThClass} text-start`}>
                        {tif(locale, "rp.date")}
                      </th>
                      <th className={`${financeThClass} text-start`}>
                        {tif(locale, "rpt.fin.col.label")}
                      </th>
                      <th className={`${financeThClass} text-end`}>
                        {tif(locale, "rpt.fin.col.debit")}
                      </th>
                      <th className={`${financeThClass} text-end`}>
                        {tif(locale, "rpt.fin.col.credit")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierLines.map((l) => (
                      <tr
                        key={l.id}
                        className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                      >
                        <td className={financeTdClass} dir="ltr">
                          {formatIsoDate(l.date, locale)}
                        </td>
                        <td className={financeTdClass}>
                          {l.href ? (
                            <Link
                              href={l.href}
                              className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                            >
                              {locale === "ar" ? l.labelAr : l.labelEn}
                            </Link>
                          ) : locale === "ar" ? (
                            l.labelAr
                          ) : (
                            l.labelEn
                          )}
                        </td>
                        <td className={`${financeThClass} text-end`} dir="ltr">
                          {l.debit
                            ? formatMoney(l.debit, l.currency, locale)
                            : "—"}
                        </td>
                        <td className={`${financeThClass} text-end`} dir="ltr">
                          {l.credit
                            ? formatMoney(l.credit, l.currency, locale)
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PageSurface>
        </>
      ) : null}
    </PageFrame>
  );
}

export function FinanceReportsWorkspace() {
  return (
    <ToastProvider>
      <ReportsInner />
    </ToastProvider>
  );
}
