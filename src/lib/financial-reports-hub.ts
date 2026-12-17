/**
 * Financial reports hub selectors — Annex 01 § التقارير المالية (TA-11-05)
 * and Annex 02 Module 02 cash flow (TA2-CFM-*).
 *
 * Every figure is per currency (USD / EGP) — amounts are never blended.
 * Cash flow derives from posted cash/bank movements only:
 *   Closing = Opening + External inflows − External outflows
 * Internal transfers are classified as transfers, not income/expense.
 * Credit sales / unpaid AP never appear as cash movements until settled.
 *
 * Frontend-local projections — not a server GL.
 */

import { listApAgingRows, buildSupplierDerivedStatement } from "@/lib/accounts-payable";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import {
  aggregateCashFlowByPeriod,
  buildCashFlowStatement,
  type CashFlowGranularity,
  type CashFlowLine,
  type CashFlowPeriodBucket,
  type CashFlowStatement,
} from "@/lib/cash-flow-statement";
import { buildCustomerDerivedStatement, listArAgingRows } from "@/lib/customer-ar";
import { listCustomers } from "@/lib/customers-store";
import { isoDateInRange, isoDateString, type DateRangeValue } from "@/lib/date-range";
import { getReceiptPaymentById } from "@/lib/receipts-payments-store";
import { listSuppliers } from "@/lib/suppliers-store";
import { getTreasuryVoucherById, treasuryVoucherClassification } from "@/lib/treasury-vouchers-store";
import type { CashMovement } from "@/types/finance";
import { movementDay } from "@/lib/treasury-movement-date";

export type FinCurrency = "USD" | "EGP";
export type TreasuryKind = "cash" | "bank";
export type PartyKind = "customer" | "supplier";
export type AgingKind = "ar" | "ap";

export const AGING_BUCKETS = ["not_due", "d1_30", "d31_60", "d61_90", "d90_plus"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

/* ───────────────────────── Cash-flow classification ───────────────────────── */

/**
 * Cash-flow class per TA2-CFM-01 / 02 / 04. Partner capital is kept apart so
 * owner draws are not mislabeled as operating expense (Annex 02 §3.6).
 */
export type CashFlowClass =
  | "customer_collection"
  | "other_receipt"
  | "supplier_payment"
  | "other_payment"
  /** Operating expense voucher (Annex 03 TA3-EXP-05). */
  | "operating_expense"
  /** Loan money in / out via a general treasury voucher (TA3-GTM-03). */
  | "loan_proceeds"
  | "loan_repayment"
  | "partner_contribution"
  | "partner_withdrawal"
  | "opening_adjustment"
  | "transfer_in"
  | "transfer_out";

export const INFLOW_CLASSES: readonly CashFlowClass[] = [
  "customer_collection",
  "other_receipt",
  "loan_proceeds",
  "partner_contribution",
  "opening_adjustment",
];
export const OUTFLOW_CLASSES: readonly CashFlowClass[] = [
  "supplier_payment",
  "other_payment",
  "operating_expense",
  "loan_repayment",
  "partner_withdrawal",
  "opening_adjustment",
];

export function classifyMovement(m: Pick<CashMovement, "referenceType" | "referenceId" | "amount">): CashFlowClass {
  if (m.referenceType === "transfer") return m.amount >= 0 ? "transfer_in" : "transfer_out";
  if (m.referenceType === "partner-capital") {
    return m.amount >= 0 ? "partner_contribution" : "partner_withdrawal";
  }
  if (m.referenceType === "adjustment") return "opening_adjustment";
  if (m.referenceType === "expense") return "operating_expense";
  if (m.referenceType === "cheque") return m.amount >= 0 ? "customer_collection" : "supplier_payment";
  if (m.referenceType === "treasury-voucher") {
    // TA3-GTM-03 — class fixed by the voucher's classification.
    const tv = getTreasuryVoucherById(m.referenceId);
    const cls = tv ? treasuryVoucherClassification(tv.classification)?.flowClass : undefined;
    return cls ?? (m.amount >= 0 ? "other_receipt" : "other_payment");
  }
  const voucher = m.referenceId ? getReceiptPaymentById(m.referenceId) : undefined;
  if (m.amount >= 0) {
    return voucher && voucher.type === "receipt" && voucher.partyType === "customer"
      ? "customer_collection"
      : "other_receipt";
  }
  return voucher && voucher.type === "payment" && voucher.partyType === "supplier"
    ? "supplier_payment"
    : "other_payment";
}

export interface ClassifiedCashFlowLine extends CashFlowLine {
  flowClass: CashFlowClass;
  kind: TreasuryKind;
}

export interface CashFlowClassTotal {
  flowClass: CashFlowClass;
  amount: number;
  count: number;
}

export interface CashFlowAccountRow {
  accountId: string;
  kind: TreasuryKind;
  code: string;
  nameEn: string;
  nameAr: string;
  currency: FinCurrency;
  status: "active" | "inactive";
  opening: number;
  inflows: number;
  outflows: number;
  transferIn: number;
  transferOut: number;
  closing: number;
  movementCount: number;
}

export interface CashFlowReport {
  currency: FinCurrency;
  opening: number;
  inflows: number;
  outflows: number;
  net: number;
  transferIn: number;
  transferOut: number;
  closing: number;
  /** TA2-CFM-AC-01 — closing equals opening + in − out. */
  formulaOk: boolean;
  inflowByClass: CashFlowClassTotal[];
  outflowByClass: CashFlowClassTotal[];
  accounts: CashFlowAccountRow[];
  periods: CashFlowPeriodBucket[];
  lines: ClassifiedCashFlowLine[];
}

type AccountSlice = {
  id: string;
  kind: TreasuryKind;
  code: string;
  nameEn: string;
  nameAr: string;
  currency: FinCurrency;
  status: "active" | "inactive";
  balance: number;
  movements: readonly CashMovement[];
};

export function listTreasuryAccounts(kind?: TreasuryKind): AccountSlice[] {
  const cash: AccountSlice[] = listCashboxes().map((c) => ({
    id: c.id,
    kind: "cash",
    code: c.code,
    nameEn: c.nameEn,
    nameAr: c.nameAr,
    currency: c.currency,
    status: c.status,
    balance: c.balance,
    movements: c.movements,
  }));
  const bank: AccountSlice[] = listBankAccounts().map((a) => ({
    id: a.id,
    kind: "bank",
    code: a.code,
    nameEn: a.nameEn,
    nameAr: a.nameAr,
    currency: a.currency,
    status: a.status,
    balance: a.balance,
    movements: a.movements,
  }));
  if (kind === "cash") return cash;
  if (kind === "bank") return bank;
  return [...cash, ...bank];
}

/** Balance at start of `period.start` = live balance − movements on/after that day. */
function accountOpening(acct: AccountSlice, period?: DateRangeValue): number {
  if (!period) return acct.balance - acct.movements.reduce((s, m) => s + m.amount, 0);
  const from = isoDateString(period.start);
  return acct.balance - acct.movements.filter((m) => movementDay(m) >= from).reduce((s, m) => s + m.amount, 0);
}

function summarizeAccount(acct: AccountSlice, period?: DateRangeValue): CashFlowAccountRow {
  const opening = accountOpening(acct, period);
  let inflows = 0;
  let outflows = 0;
  let transferIn = 0;
  let transferOut = 0;
  let movementCount = 0;
  for (const m of acct.movements) {
    if (period && !isoDateInRange(movementDay(m), period)) continue;
    movementCount += 1;
    if (m.referenceType === "transfer") {
      if (m.amount >= 0) transferIn += m.amount;
      else transferOut += Math.abs(m.amount);
    } else if (m.amount >= 0) inflows += m.amount;
    else outflows += Math.abs(m.amount);
  }
  return {
    accountId: acct.id,
    kind: acct.kind,
    code: acct.code,
    nameEn: acct.nameEn,
    nameAr: acct.nameAr,
    currency: acct.currency,
    status: acct.status,
    opening,
    inflows,
    outflows,
    transferIn,
    transferOut,
    closing: opening + inflows - outflows + transferIn - transferOut,
    movementCount,
  };
}

export function buildCashFlowAccountRows(
  period: DateRangeValue | undefined,
  options?: { kind?: TreasuryKind; currency?: FinCurrency },
): CashFlowAccountRow[] {
  return listTreasuryAccounts(options?.kind)
    .filter((a) => !options?.currency || a.currency === options.currency)
    .map((a) => summarizeAccount(a, period));
}

function classTotals(
  lines: readonly ClassifiedCashFlowLine[],
  classes: readonly CashFlowClass[],
  sign: 1 | -1,
): CashFlowClassTotal[] {
  return classes
    .map((flowClass) => {
      const hits = lines.filter((l) => l.flowClass === flowClass && Math.sign(l.amount) === sign);
      return {
        flowClass,
        amount: hits.reduce((s, l) => s + Math.abs(l.amount), 0),
        count: hits.length,
      };
    })
    .filter((t) => t.count > 0);
}

/**
 * Company-wide cash flow for one currency (TA2-CFM-03). On the consolidated
 * view internal transfers net to zero and stay outside inflows/outflows.
 */
export function buildCashFlowReport(
  period: DateRangeValue | undefined,
  currency: FinCurrency,
  granularity: CashFlowGranularity = "monthly",
  statement: CashFlowStatement = buildCashFlowStatement(period),
): CashFlowReport {
  const kindById = new Map(listTreasuryAccounts().map((a) => [a.id, a.kind] as const));
  const lines: ClassifiedCashFlowLine[] = statement.lines
    .filter((l) => l.currency === currency)
    .map((l) => ({
      ...l,
      kind: kindById.get(l.accountId) ?? "cash",
      flowClass: classifyMovement({ referenceType: l.referenceType, referenceId: l.referenceId, amount: l.amount }),
    }));
  const summary = statement.byCurrency.find((c) => c.currency === currency) ?? {
    opening: 0,
    inflows: 0,
    outflows: 0,
    transferIn: 0,
    transferOut: 0,
    closing: 0,
    formulaOk: true,
  };
  return {
    currency,
    opening: summary.opening,
    inflows: summary.inflows,
    outflows: summary.outflows,
    net: summary.inflows - summary.outflows,
    transferIn: summary.transferIn,
    transferOut: summary.transferOut,
    closing: summary.closing,
    formulaOk: Math.abs(summary.closing - (summary.opening + summary.inflows - summary.outflows)) < 0.0001,
    inflowByClass: classTotals(lines, INFLOW_CLASSES, 1),
    outflowByClass: classTotals(lines, OUTFLOW_CLASSES, -1),
    accounts: buildCashFlowAccountRows(period, { currency }),
    periods: aggregateCashFlowByPeriod(statement, granularity, currency),
    lines,
  };
}

/* ───────────────────────── Treasury movement ledgers ───────────────────────── */

export interface TreasuryLedgerRow {
  id: string;
  /** Posting timestamp. */
  at: string;
  /** Business date (document date, else posting day) — AM-41. */
  date: string;
  accountId: string;
  kind: TreasuryKind;
  accountCode: string;
  accountNameEn: string;
  accountNameAr: string;
  currency: FinCurrency;
  amount: number;
  balanceAfter: number;
  flowClass: CashFlowClass;
  referenceType: CashMovement["referenceType"];
  referenceId: string;
  noteEn: string;
  noteAr: string;
}

/** Cash-box or bank movement ledger (Annex 01 §10.1 / §10.2), newest first. */
export function listTreasuryLedger(
  kind: TreasuryKind | undefined,
  period: DateRangeValue | undefined,
  accountId?: string,
): TreasuryLedgerRow[] {
  const rows: TreasuryLedgerRow[] = [];
  for (const acct of listTreasuryAccounts(kind)) {
    if (accountId && acct.id !== accountId) continue;
    for (const m of acct.movements) {
      if (period && !isoDateInRange(movementDay(m), period)) continue;
      rows.push({
        id: `${acct.id}:${m.id}`,
        at: m.at,
        date: movementDay(m),
        accountId: acct.id,
        kind: acct.kind,
        accountCode: acct.code,
        accountNameEn: acct.nameEn,
        accountNameAr: acct.nameAr,
        currency: acct.currency,
        amount: m.amount,
        balanceAfter: m.balanceAfter,
        flowClass: classifyMovement(m),
        referenceType: m.referenceType,
        referenceId: m.referenceId,
        noteEn: m.noteEn,
        noteAr: m.noteAr,
      });
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}

export function exportTreasuryLedgerCsv(rows: readonly TreasuryLedgerRow[]): string {
  const header = "when,account,currency,class,referenceType,referenceId,amount,balanceAfter,note";
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return [
    header,
    ...rows.map((r) =>
      [
        r.at,
        r.accountCode,
        r.currency,
        r.flowClass,
        r.referenceType,
        r.referenceId,
        String(r.amount),
        String(r.balanceAfter),
        esc(r.noteEn),
      ].join(","),
    ),
  ].join("\n");
}

/* ───────────────────────── Aging ───────────────────────── */

export interface AgingInvoiceRow {
  invoiceId: string;
  invoiceNumber: string;
  partyId: string;
  partyCode: string;
  partyNameEn: string;
  partyNameAr: string;
  currency: FinCurrency;
  /** AR ages from invoice date (no due date on sales invoices); AP from due date. */
  referenceDate: string;
  daysPast: number;
  outstanding: number;
  bucket: AgingBucket;
}

export interface AgingPartyRow {
  partyId: string;
  partyCode: string;
  partyNameEn: string;
  partyNameAr: string;
  buckets: Record<AgingBucket, number>;
  total: number;
  invoiceCount: number;
  oldestDate: string;
}

export interface AgingReport {
  kind: AgingKind;
  asOf: string;
  currency: FinCurrency;
  total: number;
  buckets: Record<AgingBucket, { amount: number; count: number }>;
  invoices: AgingInvoiceRow[];
  parties: AgingPartyRow[];
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00Z`).getTime();
  const b = new Date(`${toIso}T12:00:00Z`).getTime();
  return Math.floor((b - a) / 86_400_000);
}

function emptyBuckets<T>(make: () => T): Record<AgingBucket, T> {
  return {
    not_due: make(),
    d1_30: make(),
    d31_60: make(),
    d61_90: make(),
    d90_plus: make(),
  };
}

export function listAgingInvoices(kind: AgingKind, asOf: string): AgingInvoiceRow[] {
  if (kind === "ar") {
    return listArAgingRows(asOf).map((r) => ({
      invoiceId: r.invoiceId,
      invoiceNumber: r.invoiceNumber,
      partyId: r.customerId,
      partyCode: r.customerCode,
      partyNameEn: r.customerNameEn,
      partyNameAr: r.customerNameAr,
      currency: r.currency,
      referenceDate: r.invoiceDate,
      daysPast: Math.max(0, daysBetween(r.invoiceDate, asOf)),
      outstanding: r.outstandingAmount,
      bucket: r.bucket,
    }));
  }
  return listApAgingRows(asOf).map((r) => ({
    invoiceId: r.invoiceId,
    invoiceNumber: r.invoiceNumber,
    partyId: r.supplierId,
    partyCode: r.supplierCode,
    partyNameEn: r.supplierNameEn,
    partyNameAr: r.supplierNameAr,
    currency: r.currency,
    referenceDate: r.dueDate,
    daysPast: Math.max(0, daysBetween(r.dueDate, asOf)),
    outstanding: r.outstandingAmount,
    bucket: r.bucket,
  }));
}

export function buildAgingReport(
  kind: AgingKind,
  asOf: string,
  currency: FinCurrency,
  invoicesAll: readonly AgingInvoiceRow[] = listAgingInvoices(kind, asOf),
): AgingReport {
  const invoices = invoicesAll
    .filter((r) => r.currency === currency && r.outstanding > 0)
    .sort((a, b) => b.daysPast - a.daysPast || b.outstanding - a.outstanding);
  const buckets = emptyBuckets(() => ({ amount: 0, count: 0 }));
  const byParty = new Map<string, AgingPartyRow>();
  for (const inv of invoices) {
    buckets[inv.bucket].amount += inv.outstanding;
    buckets[inv.bucket].count += 1;
    let p = byParty.get(inv.partyId);
    if (!p) {
      p = {
        partyId: inv.partyId,
        partyCode: inv.partyCode,
        partyNameEn: inv.partyNameEn,
        partyNameAr: inv.partyNameAr,
        buckets: emptyBuckets(() => 0),
        total: 0,
        invoiceCount: 0,
        oldestDate: inv.referenceDate,
      };
      byParty.set(inv.partyId, p);
    }
    p.buckets[inv.bucket] += inv.outstanding;
    p.total += inv.outstanding;
    p.invoiceCount += 1;
    if (inv.referenceDate < p.oldestDate) p.oldestDate = inv.referenceDate;
  }
  return {
    kind,
    asOf,
    currency,
    total: invoices.reduce((s, r) => s + r.outstanding, 0),
    buckets,
    invoices,
    parties: [...byParty.values()].sort((a, b) => b.total - a.total),
  };
}

export function exportAgingReportCsv(report: AgingReport): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const header = `invoice,partyCode,party,currency,${report.kind === "ar" ? "invoiceDate" : "dueDate"},daysPast,outstanding,bucket`;
  return [
    header,
    ...report.invoices.map((r) =>
      [
        r.invoiceNumber,
        r.partyCode,
        esc(r.partyNameEn),
        r.currency,
        r.referenceDate,
        String(r.daysPast),
        String(r.outstanding),
        r.bucket,
      ].join(","),
    ),
  ].join("\n");
}

/* ───────────────────────── Party statements ───────────────────────── */

export interface PartyStatementLine {
  id: string;
  date: string;
  kind: "invoice" | "receipt" | "return" | "payment" | "credit";
  labelEn: string;
  labelAr: string;
  debit: number;
  credit: number;
  balance: number;
  href: string | null;
}

export interface PartyStatement {
  kind: PartyKind;
  partyId: string;
  currency: FinCurrency;
  /** Balance before the period start (Σ debit − Σ credit). */
  opening: number;
  debits: number;
  credits: number;
  closing: number;
  lines: PartyStatementLine[];
  /** Currencies the party has any posted activity in. */
  currencies: FinCurrency[];
  lastActivity: string | null;
}

type RawLine = Omit<PartyStatementLine, "balance"> & { currency: FinCurrency };

function rawStatementLines(kind: PartyKind, partyId: string): RawLine[] {
  return kind === "customer"
    ? buildCustomerDerivedStatement(partyId)
    : buildSupplierDerivedStatement(partyId);
}

/**
 * Customer: debit = invoice, credit = receipt / return → balance owed to us.
 * Supplier: debit = invoice, credit = payment → balance we owe.
 */
export function buildPartyStatement(
  kind: PartyKind,
  partyId: string,
  currency: FinCurrency,
  period?: { from: string; to: string },
): PartyStatement {
  const raw = rawStatementLines(kind, partyId);
  const currencies = (["USD", "EGP"] as const).filter((c) => raw.some((l) => l.currency === c));
  const mine = raw
    .filter((l) => l.currency === currency)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  let opening = 0;
  const inPeriod: RawLine[] = [];
  for (const l of mine) {
    if (period && l.date < period.from) opening += l.debit - l.credit;
    else if (!period || l.date <= period.to) inPeriod.push(l);
  }
  let running = opening;
  const lines = inPeriod.map((l) => {
    running += l.debit - l.credit;
    return {
      id: l.id,
      date: l.date,
      kind: l.kind,
      labelEn: l.labelEn,
      labelAr: l.labelAr,
      debit: l.debit,
      credit: l.credit,
      balance: running,
      href: l.href,
    };
  });
  const debits = lines.reduce((s, l) => s + l.debit, 0);
  const credits = lines.reduce((s, l) => s + l.credit, 0);
  return {
    kind,
    partyId,
    currency,
    opening,
    debits,
    credits,
    closing: opening + debits - credits,
    lines,
    currencies,
    lastActivity: mine.length > 0 ? mine[mine.length - 1]!.date : null,
  };
}

export function exportPartyStatementCsv(statement: PartyStatement): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return [
    "date,kind,document,debit,credit,balance,currency",
    `,opening,,,,${statement.opening},${statement.currency}`,
    ...statement.lines.map((l) =>
      [l.date, l.kind, esc(l.labelEn), String(l.debit), String(l.credit), String(l.balance), statement.currency].join(","),
    ),
  ].join("\n");
}

export interface PartyBalanceRow {
  partyId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  status: string;
  debits: number;
  credits: number;
  balance: number;
  documentCount: number;
  lastActivity: string | null;
}

/** Statement index — one row per party with activity (or all parties) in a currency. */
export function listPartyBalances(kind: PartyKind, currency: FinCurrency): PartyBalanceRow[] {
  const parties =
    kind === "customer"
      ? listCustomers().map((c) => ({ id: c.id, code: c.code, nameEn: c.nameEn, nameAr: c.nameAr, status: c.status }))
      : listSuppliers().map((s) => ({ id: s.id, code: s.code, nameEn: s.nameEn, nameAr: s.nameAr, status: s.status }));
  return parties
    .map((p) => {
      const lines = rawStatementLines(kind, p.id).filter((l) => l.currency === currency);
      const debits = lines.reduce((s, l) => s + l.debit, 0);
      const credits = lines.reduce((s, l) => s + l.credit, 0);
      const last = lines.reduce<string | null>((m, l) => (m == null || l.date > m ? l.date : m), null);
      return {
        partyId: p.id,
        code: p.code,
        nameEn: p.nameEn,
        nameAr: p.nameAr,
        status: p.status,
        debits,
        credits,
        balance: debits - credits,
        documentCount: lines.length,
        lastActivity: last,
      };
    })
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || b.documentCount - a.documentCount);
}

/* ───────────────────────── Hub overview ───────────────────────── */

export interface FinancialHubOverview {
  currency: FinCurrency;
  cashBalance: number;
  cashAccounts: number;
  bankBalance: number;
  bankAccounts: number;
  cashFlow: CashFlowReport;
  ar: AgingReport;
  ap: AgingReport;
  topDebtors: PartyBalanceRow[];
  topCreditors: PartyBalanceRow[];
  recent: TreasuryLedgerRow[];
}

export function buildFinancialHubOverview(
  period: DateRangeValue,
  currency: FinCurrency,
  asOf: string,
  granularity: CashFlowGranularity = "monthly",
): FinancialHubOverview {
  const accounts = listTreasuryAccounts().filter((a) => a.currency === currency && a.status === "active");
  const cash = accounts.filter((a) => a.kind === "cash");
  const bank = accounts.filter((a) => a.kind === "bank");
  return {
    currency,
    cashBalance: cash.reduce((s, a) => s + a.balance, 0),
    cashAccounts: cash.length,
    bankBalance: bank.reduce((s, a) => s + a.balance, 0),
    bankAccounts: bank.length,
    cashFlow: buildCashFlowReport(period, currency, granularity),
    ar: buildAgingReport("ar", asOf, currency),
    ap: buildAgingReport("ap", asOf, currency),
    topDebtors: listPartyBalances("customer", currency).filter((r) => r.balance > 0).slice(0, 5),
    topCreditors: listPartyBalances("supplier", currency).filter((r) => r.balance > 0).slice(0, 5),
    recent: listTreasuryLedger(undefined, period).filter((r) => r.currency === currency).slice(0, 8),
  };
}
