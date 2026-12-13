/**
 * Fiscal year hub selectors (Annex 02 §4 TA2-FY-* · §5 TA2-FYC-*).
 *
 * Read-only aggregates over browser-local documents. Period association is by
 * document date (TA2-FY-10 — never silently re-period). Closing remains an
 * operational snapshot, not a double-entry GL close (DEC-TA2-GL-01).
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import { isoDateString, type DateRangeValue } from "@/lib/date-range";
import {
  buildCashFlowSummaries,
  type CashFlowSummary,
  type Currency,
  type CurrencyPair,
} from "@/lib/finance-hub";
import { listExpenses } from "@/lib/expenses-store";
import { listFiscalYears } from "@/lib/fiscal-years-store";
import { importCostStatus, listImportCosts } from "@/lib/import-costs-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { buildProfitReport, profitReportTotals, type ProfitReportTotals } from "@/lib/profit-reports";
import { listPurchaseInvoices, purchaseInvoiceTotal } from "@/lib/purchase-invoices-store";
import { listPurchaseReturns } from "@/lib/purchase-returns-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { listSalesInvoices, salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import type { FiscalClosingSnapshot } from "@/types/fiscal-close";
import type { FiscalYearRecord } from "@/types/fiscal-year";

const DAY_MS = 86_400_000;

function parseIso(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Inclusive day count between two ISO dates. */
export function daysBetweenInclusive(startIso: string, endIso: string): number {
  return Math.round((parseIso(endIso).getTime() - parseIso(startIso).getTime()) / DAY_MS) + 1;
}

export function fiscalYearPeriod(fy: Pick<FiscalYearRecord, "startDate" | "endDate">): DateRangeValue {
  const start = parseIso(fy.startDate);
  const end = parseIso(fy.endDate);
  end.setHours(23, 59, 59, 999);
  return { start, end, preset: "custom" };
}

/** Local calendar day of an ISO timestamp (posting times are stored in UTC). */
function localDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : isoDateString(d);
}

function inFy(iso: string, fy: Pick<FiscalYearRecord, "startDate" | "endDate">): boolean {
  const d = iso.slice(0, 10);
  return d >= fy.startDate && d <= fy.endDate;
}

/* ─────────────────────────── Phase / progress ─────────────────────────── */

export type FiscalYearPhase = "past" | "current" | "future";

export interface FiscalYearTimeline {
  phase: FiscalYearPhase;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  progressPct: number;
}

export function fiscalYearTimeline(
  fy: Pick<FiscalYearRecord, "startDate" | "endDate">,
  today: string = todayIsoDate(),
): FiscalYearTimeline {
  const totalDays = Math.max(1, daysBetweenInclusive(fy.startDate, fy.endDate));
  const phase: FiscalYearPhase = today < fy.startDate ? "future" : today > fy.endDate ? "past" : "current";
  const elapsedDays =
    phase === "future" ? 0 : phase === "past" ? totalDays : daysBetweenInclusive(fy.startDate, today);
  return {
    phase,
    totalDays,
    elapsedDays,
    remainingDays: totalDays - elapsedDays,
    progressPct: Math.round((elapsedDays / totalDays) * 100),
  };
}

/** Year that contains `today`, else the latest open year (TA2-FY-02). */
export function pickCurrentFiscalYear(
  years: readonly FiscalYearRecord[],
  today: string = todayIsoDate(),
): FiscalYearRecord | undefined {
  const containing = years.find((y) => y.startDate <= today && today <= y.endDate);
  if (containing) return containing;
  return [...years]
    .filter((y) => y.status === "open")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
}

/* ─────────────────────────── Document totals (TA2-FY-07) ─────────────────────────── */

const zeroPair = (): CurrencyPair => ({ USD: 0, EGP: 0 });

export interface FiscalYearDocTotals {
  sales: CurrencyPair;
  salesCount: number;
  purchases: CurrencyPair;
  purchaseCount: number;
  receipts: CurrencyPair;
  payments: CurrencyPair;
  voucherCount: number;
}

export function buildFiscalYearDocTotals(fy: Pick<FiscalYearRecord, "startDate" | "endDate">): FiscalYearDocTotals {
  const out: FiscalYearDocTotals = {
    sales: zeroPair(),
    salesCount: 0,
    purchases: zeroPair(),
    purchaseCount: 0,
    receipts: zeroPair(),
    payments: zeroPair(),
    voucherCount: 0,
  };
  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted" || !inFy(inv.invoiceDate, fy)) continue;
    out.sales[inv.currency] += salesInvoiceTotal(inv);
    out.salesCount += 1;
  }
  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted" || !inFy(inv.invoiceDate, fy)) continue;
    out.purchases[inv.currency] += purchaseInvoiceTotal(inv);
    out.purchaseCount += 1;
  }
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted" || !inFy(v.documentDate, fy)) continue;
    (v.type === "receipt" ? out.receipts : out.payments)[v.currency] += v.amount;
    out.voucherCount += 1;
  }
  return out;
}

export interface FiscalYearMonthPoint {
  key: string;
  sales: number;
  purchases: number;
  net: number;
}

/** Month buckets spanning the whole fiscal year (non-calendar years supported). */
export function buildFiscalYearMonthly(
  fy: Pick<FiscalYearRecord, "startDate" | "endDate">,
  currency: Currency,
): FiscalYearMonthPoint[] {
  const keys: string[] = [];
  const cursor = parseIso(fy.startDate);
  cursor.setDate(1);
  const lastKey = fy.endDate.slice(0, 7);
  for (let guard = 0; guard < 60; guard += 1) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    keys.push(key);
    if (key >= lastKey) break;
    cursor.setMonth(cursor.getMonth() + 1);
  }
  const map = new Map(keys.map((k) => [k, { key: k, sales: 0, purchases: 0, net: 0 }]));
  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted" || inv.currency !== currency || !inFy(inv.invoiceDate, fy)) continue;
    const p = map.get(inv.invoiceDate.slice(0, 7));
    if (p) p.sales += salesInvoiceTotal(inv);
  }
  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted" || inv.currency !== currency || !inFy(inv.invoiceDate, fy)) continue;
    const p = map.get(inv.invoiceDate.slice(0, 7));
    if (p) p.purchases += purchaseInvoiceTotal(inv);
  }
  return keys.map((k) => {
    const p = map.get(k)!;
    return { ...p, net: p.sales - p.purchases };
  });
}

export interface FiscalYearSummary {
  fy: FiscalYearRecord;
  timeline: FiscalYearTimeline;
  docs: FiscalYearDocTotals;
  /** Gross profit estimate in USD (catalog cost basis — not net profit). */
  profit: ProfitReportTotals;
  cash: Record<Currency, CashFlowSummary>;
}

export function buildFiscalYearSummary(fy: FiscalYearRecord, today: string = todayIsoDate()): FiscalYearSummary {
  const period = fiscalYearPeriod(fy);
  return {
    fy,
    timeline: fiscalYearTimeline(fy, today),
    docs: buildFiscalYearDocTotals(fy),
    profit: profitReportTotals(buildProfitReport(period)),
    cash: buildCashFlowSummaries(period),
  };
}

/* ─────────────────────────── Pre-close checks (TA2-FYC-03) ─────────────────────────── */

export type PreCloseSeverity = "blocker" | "warning" | "ok" | "info";

export type PreCloseCheckId =
  | "status"
  | "drafts-sales"
  | "drafts-purchases"
  | "drafts-vouchers"
  | "drafts-expenses"
  | "drafts-returns"
  | "allocations-pending"
  | "year-not-ended"
  | "prior-open"
  | "cash-reconciled"
  | "cost-incomplete"
  | "next-year";

export interface PreCloseCheck {
  id: PreCloseCheckId;
  severity: PreCloseSeverity;
  count?: number;
  /** Related fiscal year code (prior open / next year). */
  ref?: string;
  href?: string;
}

export function buildPreCloseChecks(
  fy: FiscalYearRecord,
  summary: Pick<FiscalYearSummary, "cash" | "profit">,
  today: string = todayIsoDate(),
  years: readonly FiscalYearRecord[] = listFiscalYears(),
): PreCloseCheck[] {
  const checks: PreCloseCheck[] = [];
  checks.push({ id: "status", severity: fy.status === "closed" ? "blocker" : "ok" });

  const draftSales = listSalesInvoices().filter((i) => i.status === "draft" && inFy(i.invoiceDate, fy)).length;
  const draftPurch = listPurchaseInvoices().filter((i) => i.status === "draft" && inFy(i.invoiceDate, fy)).length;
  const draftVouchers = listReceiptsPayments().filter((v) => v.status === "draft" && inFy(v.documentDate, fy)).length;
  checks.push({ id: "drafts-sales", severity: draftSales ? "warning" : "ok", count: draftSales, href: "/sales-invoices" });
  checks.push({ id: "drafts-purchases", severity: draftPurch ? "warning" : "ok", count: draftPurch, href: "/purchase-invoices" });
  checks.push({ id: "drafts-vouchers", severity: draftVouchers ? "warning" : "ok", count: draftVouchers, href: "/receipts-payments" });

  // EQ-41 — TA2-FYC-03 step 1 also names unposted documents and incomplete
  // allocations. Soft warnings only: what must happen to them is DEC-TA2-FY-CLOSE.
  const draftExpenses = listExpenses().filter((e) => e.status === "draft" && inFy(e.documentDate, fy)).length;
  checks.push({ id: "drafts-expenses", severity: draftExpenses ? "warning" : "ok", count: draftExpenses, href: "/expenses" });
  const draftSalesReturns = listSalesReturns().filter((r) => r.status === "draft" && inFy(r.returnDate, fy)).length;
  const draftPurchaseReturns = listPurchaseReturns().filter((r) => r.status === "draft" && inFy(r.returnDate, fy)).length;
  const draftReturns = draftSalesReturns + draftPurchaseReturns;
  checks.push({
    id: "drafts-returns",
    severity: draftReturns ? "warning" : "ok",
    count: draftReturns,
    href: draftSalesReturns || !draftPurchaseReturns ? "/sales-returns" : "/purchase-returns",
  });
  // Shipments received into stock in this year whose landed-cost worksheet is not approved.
  const receivedInFy = new Set(
    listImportShipments()
      .filter((s) => s.stockPostedAt && inFy(localDay(s.stockPostedAt), fy))
      .map((s) => s.id),
  );
  const pendingAllocations = listImportCosts().filter(
    (c) => receivedInFy.has(c.shipmentId) && importCostStatus(c) !== "approved",
  ).length;
  checks.push({
    id: "allocations-pending",
    severity: pendingAllocations ? "warning" : "ok",
    count: pendingAllocations,
    href: "/import-costs",
  });

  checks.push({ id: "year-not-ended", severity: today < fy.endDate ? "warning" : "ok" });

  const prior = years
    .filter((y) => y.id !== fy.id && y.status === "open" && y.endDate < fy.startDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  checks.push({ id: "prior-open", severity: prior ? "warning" : "ok", ref: prior?.code, href: prior ? `/fiscal-years/${prior.id}` : undefined });

  const reconciled = summary.cash.EGP.reconciled && summary.cash.USD.reconciled;
  checks.push({ id: "cash-reconciled", severity: reconciled ? "ok" : "warning" });

  checks.push({ id: "cost-incomplete", severity: summary.profit.costIncomplete ? "info" : "ok" });

  const next = years
    .filter((y) => y.startDate > fy.endDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  checks.push({ id: "next-year", severity: next ? "ok" : "info", ref: next?.code, href: next ? `/fiscal-years/${next.id}` : undefined });

  return checks;
}

export function preCloseCounts(checks: readonly PreCloseCheck[]) {
  return {
    blockers: checks.filter((c) => c.severity === "blocker").length,
    warnings: checks.filter((c) => c.severity === "warning").length,
    passed: checks.filter((c) => c.severity === "ok").length,
  };
}

/* ─────────────────────────── Opening vs closing (TA2-FYC-02-03) ─────────────────────────── */

export type SnapshotLineId =
  | "cash-egp"
  | "cash-usd"
  | "bank-egp"
  | "bank-usd"
  | "ar-egp"
  | "ar-usd"
  | "ap-egp"
  | "ap-usd"
  | "inventory-egp"
  | "inventory-usd"
  | "capital";

export interface SnapshotLine {
  id: SnapshotLineId;
  /** null — partner capital total as stored by the close (currency not split). */
  currency: Currency | null;
  value: number | null;
}

export function snapshotLines(s: FiscalClosingSnapshot): SnapshotLine[] {
  return [
    { id: "cash-egp", currency: "EGP", value: s.cash.egp },
    { id: "cash-usd", currency: "USD", value: s.cash.usd },
    { id: "bank-egp", currency: "EGP", value: s.bank.egp },
    { id: "bank-usd", currency: "USD", value: s.bank.usd },
    { id: "ar-egp", currency: "EGP", value: s.receivables.egp },
    { id: "ar-usd", currency: "USD", value: s.receivables.usd },
    { id: "ap-egp", currency: "EGP", value: s.payables.egp },
    { id: "ap-usd", currency: "USD", value: s.payables.usd },
    { id: "inventory-egp", currency: "EGP", value: s.inventory.totalValueEgp },
    { id: "inventory-usd", currency: "USD", value: s.inventory.totalValueUsd },
    { id: "capital", currency: null, value: s.partnerCapitalTotal },
  ];
}

export interface SnapshotVariance {
  id: SnapshotLineId;
  currency: Currency | null;
  closing: number | null;
  opening: number | null;
  variance: number;
}

export function compareSnapshots(
  closing: FiscalClosingSnapshot,
  opening: FiscalClosingSnapshot,
): { lines: SnapshotVariance[]; matched: boolean } {
  const open = new Map(snapshotLines(opening).map((l) => [l.id, l.value]));
  const lines = snapshotLines(closing).map((l) => {
    const o = open.get(l.id) ?? null;
    const variance = (o ?? 0) - (l.value ?? 0);
    return { id: l.id, currency: l.currency, closing: l.value, opening: o, variance };
  });
  return { lines, matched: lines.every((l) => Math.abs(l.variance) < 0.005) };
}
