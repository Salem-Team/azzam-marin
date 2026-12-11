/**
 * Finance overview dashboard selectors — frontend-local projections.
 * Sales / purchases / spread are operational estimates — not a formal P&L.
 */

import { listApAgingRows } from "@/lib/accounts-payable";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { listClientActivity } from "@/lib/client-activity-store";
import { listArAgingRows } from "@/lib/customer-ar";
import {
  isoDateInRange,
  isoDateString,
  type DateRangeValue,
} from "@/lib/date-range";
import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import {
  buildFinanceOverviewKpis,
  type FinanceOverviewKpis,
} from "@/lib/finance-balances";
import {
  overduePayablesByCurrency,
  overdueReceivablesByCurrency,
} from "@/lib/finance-reports";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  listSalesInvoices,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { buildSalesTrendMonths } from "@/lib/dashboard-sales-trend";

export interface FinancePeriodTotals {
  salesUsd: number;
  salesEgp: number;
  purchasesUsd: number;
  purchasesEgp: number;
  /** Posted sales − posted purchases by currency (not net accounting profit). */
  spreadUsd: number;
  spreadEgp: number;
  /** EGP projection when FX converts USD; null if FX missing and USD > 0. */
  salesEgpProjected: number | null;
  purchasesEgpProjected: number | null;
  spreadEgpProjected: number | null;
}

function projectToEgp(
  usd: number,
  egp: number,
  asOf: string,
): number | null {
  if (usd <= 0) return egp;
  const converted = convertUsdToEgp(usd, asOf);
  if (converted == null) return egp > 0 ? egp : null;
  return egp + converted;
}

export function buildFinancePeriodTotals(
  period?: DateRangeValue,
): FinancePeriodTotals {
  const asOf = period
    ? isoDateString(period.end)
    : new Date().toISOString().slice(0, 10);

  let salesUsd = 0;
  let salesEgp = 0;
  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    if (period && !isoDateInRange(inv.invoiceDate, period)) continue;
    const total = salesInvoiceTotal(inv);
    if (inv.currency === "EGP") salesEgp += total;
    else salesUsd += total;
  }

  let purchasesUsd = 0;
  let purchasesEgp = 0;
  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted") continue;
    if (period && !isoDateInRange(inv.invoiceDate, period)) continue;
    const total = purchaseInvoiceTotal(inv);
    if (inv.currency === "EGP") purchasesEgp += total;
    else purchasesUsd += total;
  }

  return {
    salesUsd,
    salesEgp,
    purchasesUsd,
    purchasesEgp,
    spreadUsd: salesUsd - purchasesUsd,
    spreadEgp: salesEgp - purchasesEgp,
    salesEgpProjected: projectToEgp(salesUsd, salesEgp, asOf),
    purchasesEgpProjected: projectToEgp(purchasesUsd, purchasesEgp, asOf),
    spreadEgpProjected: projectToEgp(
      salesUsd - purchasesUsd,
      salesEgp - purchasesEgp,
      asOf,
    ),
  };
}

export interface TreasuryDistributionSlice {
  id: string;
  nameEn: string;
  nameAr: string;
  /** Display amount in account currency. */
  amount: number;
  currency: "USD" | "EGP";
  /** EGP projection for donut when FX available. */
  egpValue: number | null;
}

export function buildTreasuryDistribution(): {
  slices: TreasuryDistributionSlice[];
  totalEgp: number | null;
  missingFx: boolean;
} {
  const asOf = new Date().toISOString().slice(0, 10);
  const slices: TreasuryDistributionSlice[] = [];
  let missingFx = false;
  let totalEgp = 0;
  let anyEgp = false;

  for (const c of listCashboxes()) {
    if (c.status !== "active" || c.balance === 0) continue;
    let egpValue: number | null = c.balance;
    if (c.currency === "USD") {
      egpValue = convertUsdToEgp(c.balance, asOf);
      if (egpValue == null) missingFx = true;
    }
    if (egpValue != null) {
      totalEgp += egpValue;
      anyEgp = true;
    }
    slices.push({
      id: `cash-${c.id}`,
      nameEn: `Cash · ${c.code}`,
      nameAr: `صندوق · ${c.code}`,
      amount: c.balance,
      currency: c.currency,
      egpValue,
    });
  }

  for (const b of listBankAccounts()) {
    if (b.status !== "active" || b.balance === 0) continue;
    let egpValue: number | null = b.balance;
    if (b.currency === "USD") {
      egpValue = convertUsdToEgp(b.balance, asOf);
      if (egpValue == null) missingFx = true;
    }
    if (egpValue != null) {
      totalEgp += egpValue;
      anyEgp = true;
    }
    slices.push({
      id: `bank-${b.id}`,
      nameEn: `Bank · ${b.code}`,
      nameAr: `بنك · ${b.code}`,
      amount: b.balance,
      currency: b.currency,
      egpValue,
    });
  }

  return {
    slices,
    totalEgp: anyEgp && !missingFx ? totalEgp : anyEgp ? totalEgp : null,
    missingFx,
  };
}

export interface FinanceAccountSummaryRow {
  id: string;
  kind: "cashbox" | "bank";
  code: string;
  nameEn: string;
  nameAr: string;
  currency: "USD" | "EGP";
  balance: number;
  href: string;
}

export function listFinanceAccountSummaries(): FinanceAccountSummaryRow[] {
  const rows: FinanceAccountSummaryRow[] = [];
  for (const c of listCashboxes()) {
    if (c.status !== "active") continue;
    rows.push({
      id: c.id,
      kind: "cashbox",
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      currency: c.currency,
      balance: c.balance,
      href: "/cashboxes",
    });
  }
  for (const b of listBankAccounts()) {
    if (b.status !== "active") continue;
    rows.push({
      id: b.id,
      kind: "bank",
      code: b.code,
      nameEn: b.nameEn,
      nameAr: b.nameAr,
      currency: b.currency,
      balance: b.balance,
      href: "/bank-accounts",
    });
  }
  return rows.sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
}

export interface FinanceRecentRow {
  id: string;
  at: string;
  kind: "receipt" | "payment" | "activity";
  labelEn: string;
  labelAr: string;
  amount: number | null;
  currency: "USD" | "EGP" | null;
  status: string;
  href: string;
}

export function listRecentFinanceActivity(limit = 8): FinanceRecentRow[] {
  const rows: FinanceRecentRow[] = [];

  for (const v of listReceiptsPayments()) {
    if (v.status === "draft") continue;
    rows.push({
      id: v.id,
      at: v.postedAt ?? v.updatedAt ?? v.documentDate,
      kind: v.type,
      labelEn: `${v.type === "receipt" ? "Receipt" : "Payment"} ${v.number}`,
      labelAr: `${v.type === "receipt" ? "مقبوض" : "مدفوع"} ${v.number}`,
      amount: v.type === "receipt" ? v.amount : -v.amount,
      currency: v.currency,
      status: v.status,
      href: `/receipts-payments?rp=${encodeURIComponent(v.id)}`,
    });
  }

  for (const e of listClientActivity()) {
    if (
      e.entityType !== "receipt-payment" &&
      e.entityType !== "cashbox" &&
      e.entityType !== "bank-account"
    ) {
      continue;
    }
    if (rows.some((r) => r.id === e.entityId && r.kind !== "activity")) continue;
    rows.push({
      id: e.id,
      at: e.createdAt,
      kind: "activity",
      labelEn: e.summaryEn,
      labelAr: e.summaryAr,
      amount: null,
      currency: null,
      status: e.action,
      href:
        e.entityType === "bank-account"
          ? "/bank-accounts"
          : e.entityType === "cashbox"
            ? "/cashboxes"
            : `/receipts-payments?rp=${encodeURIComponent(e.entityId)}`,
    });
  }

  return rows
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}

export interface FinanceIndicators {
  overdueArUsd: number;
  overdueArEgp: number;
  overdueApUsd: number;
  overdueApEgp: number;
  arTotalUsd: number;
  arTotalEgp: number;
  apTotalUsd: number;
  apTotalEgp: number;
  /** USD overdue / USD AR — null when no USD AR. */
  overdueArRatioUsd: number | null;
  overdueApRatioUsd: number | null;
  arAgingCount: number;
  apAgingCount: number;
}

export function buildFinanceIndicators(): FinanceIndicators {
  const kpi = buildFinanceOverviewKpis();
  const overdueAr = overdueReceivablesByCurrency();
  const overdueAp = overduePayablesByCurrency();
  const arAgingCount = listArAgingRows().length;
  const apAgingCount = listApAgingRows().length;
  return {
    overdueArUsd: overdueAr.USD,
    overdueArEgp: overdueAr.EGP,
    overdueApUsd: overdueAp.USD,
    overdueApEgp: overdueAp.EGP,
    arTotalUsd: kpi.accountsReceivableUsd,
    arTotalEgp: kpi.accountsReceivableEgp,
    apTotalUsd: kpi.accountsPayableUsd,
    apTotalEgp: kpi.accountsPayableEgp,
    overdueArRatioUsd:
      kpi.accountsReceivableUsd > 0.009
        ? overdueAr.USD / kpi.accountsReceivableUsd
        : null,
    overdueApRatioUsd:
      kpi.accountsPayableUsd > 0.009
        ? overdueAp.USD / kpi.accountsPayableUsd
        : null,
    arAgingCount,
    apAgingCount,
  };
}

export function listFinanceTrendMonths() {
  return buildSalesTrendMonths();
}

export type { FinanceOverviewKpis };
