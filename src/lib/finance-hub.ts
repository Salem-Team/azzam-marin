/**
 * Finance hub selectors — treasury, cash flow, aging and account statements.
 *
 * Annex 01 §10 (cashbox, banks, customer / supplier accounts) and
 * Annex 02 §3 (TA2-CFM-*) rules applied here:
 *
 * - Closing = Opening + Inflows − Outflows, per currency (no silent FX math).
 * - Inflows / outflows come only from posted treasury movements: credit sales
 *   and unpaid supplier invoices never appear until a voucher posts.
 * - Internal transfers are classified as `transfer` and excluded from
 *   inflows / outflows (they net to zero on the consolidated view).
 * - Partner capital movements are `financing`, not operating cash.
 * - Opening-balance adjustments are an explicitly classified "other" flow.
 * - A voided voucher's reversal nets against its original side.
 *
 * Frontend-local projections — not a server ledger or GL.
 */

import { listApAgingRows, type ApAgingBucket } from "@/lib/accounts-payable";
import { getBankAccountById, listBankAccounts } from "@/lib/bank-accounts-store";
import { getCashboxById, listCashboxes } from "@/lib/cashboxes-store";
import { listArAgingRows } from "@/lib/customer-ar";
import { getCustomerById } from "@/lib/customers-store";
import { isoDateInRange, isoDateString, type DateRangeValue } from "@/lib/date-range";
import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import { buildCustomerBalanceRows, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { chequeDetailsHref, treasuryTransferDetailsHref, treasuryVoucherDetailsHref } from "@/lib/record-routes";
import { getTreasuryVoucherById } from "@/lib/treasury-vouchers-store";
import type { CashMovement, ReceiptPaymentRecord } from "@/types/finance";
import { movementDay, compareMovements } from "@/lib/treasury-movement-date";

export type Currency = "USD" | "EGP";
export type TreasuryKind = "cashbox" | "bank";

export const CURRENCIES: readonly Currency[] = ["EGP", "USD"];

/* ─────────────────────────── Classification ─────────────────────────── */

export type CashFlowCategory =
  /** Customer collections (posted receipts, net of voids). */
  | "collection"
  /** Supplier payments (posted payments, net of voids). */
  | "payment"
  /** Operating expenses (TA3-EXP-05), net of voids. Was folded into "payment",
   * so the account statement labelled every expense "Supplier payment" (EQ-08). */
  | "expense"
  /** Partner capital contributions / withdrawals. */
  | "financing"
  /** Opening-balance or manual balance adjustments. */
  | "adjustment"
  /** General treasury deposit / withdrawal (TA3-GTM) — not a customer or supplier. */
  | "general"
  /** Internal transfer between company accounts — excluded from in/out. */
  | "transfer";

export interface ClassifiedMovement {
  category: CashFlowCategory;
  /** Contribution to inflows (may be negative for a voided receipt). */
  inflow: number;
  /** Contribution to outflows (may be negative for a voided payment). */
  outflow: number;
  voucher: ReceiptPaymentRecord | undefined;
}

function voucherIndex(): Map<string, ReceiptPaymentRecord> {
  return new Map(listReceiptsPayments().map((v) => [v.id, v]));
}

export function classifyMovement(
  m: CashMovement,
  vouchers: Map<string, ReceiptPaymentRecord> = voucherIndex(),
): ClassifiedMovement {
  if (m.referenceType === "transfer") {
    return { category: "transfer", inflow: 0, outflow: 0, voucher: undefined };
  }
  if (m.referenceType === "partner-capital") {
    return {
      category: "financing",
      inflow: m.amount > 0 ? m.amount : 0,
      outflow: m.amount < 0 ? -m.amount : 0,
      voucher: undefined,
    };
  }
  if (m.referenceType === "expense") {
    // Operating expense (TA3-EXP-05): an outflow; its void (+) nets on the same side.
    return { category: "expense", inflow: 0, outflow: -m.amount, voucher: undefined };
  }
  if (m.referenceType === "cheque") {
    // TA3-CHQ — a collected received cheque is a customer collection (+); a
    // cleared issued cheque is a supplier payment (−).
    return m.amount >= 0
      ? { category: "collection", inflow: m.amount, outflow: 0, voucher: undefined }
      : { category: "payment", inflow: 0, outflow: -m.amount, voucher: undefined };
  }
  if (m.referenceType === "treasury-voucher") {
    // Deposits add (+), withdrawals take (−); a void lands on the same side and nets.
    const v = getTreasuryVoucherById(m.referenceId);
    const isWithdrawal = v ? v.direction === "withdrawal" : m.amount < 0;
    return isWithdrawal
      ? { category: "general", inflow: 0, outflow: -m.amount, voucher: undefined }
      : { category: "general", inflow: m.amount, outflow: 0, voucher: undefined };
  }
  if (m.referenceType === "receipt-payment") {
    const voucher = vouchers.get(m.referenceId);
    // Receipts add cash (+) and their void reverses it (−): both land on the
    // inflow side so the pair nets to zero. Payments mirror that on outflows.
    const isPayment = voucher ? voucher.type === "payment" : m.amount < 0;
    return isPayment
      ? { category: "payment", inflow: 0, outflow: -m.amount, voucher }
      : { category: "collection", inflow: m.amount, outflow: 0, voucher };
  }
  return {
    category: "adjustment",
    inflow: m.amount > 0 ? m.amount : 0,
    outflow: m.amount < 0 ? -m.amount : 0,
    voucher: undefined,
  };
}

/* ─────────────────────────── Accounts ─────────────────────────── */

export interface TreasuryAccount {
  id: string;
  kind: TreasuryKind;
  code: string;
  nameEn: string;
  nameAr: string;
  bankName: string | null;
  accountNumber: string | null;
  currency: Currency;
  balance: number;
  status: "active" | "inactive";
  movements: readonly CashMovement[];
  createdAt: string;
  updatedAt: string;
}

export function listTreasuryAccounts(kind?: TreasuryKind): TreasuryAccount[] {
  const out: TreasuryAccount[] = [];
  if (!kind || kind === "cashbox") {
    for (const c of listCashboxes()) {
      out.push({
        id: c.id,
        kind: "cashbox",
        code: c.code,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        bankName: null,
        accountNumber: null,
        currency: c.currency,
        balance: c.balance,
        status: c.status,
        movements: c.movements,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      });
    }
  }
  if (!kind || kind === "bank") {
    for (const b of listBankAccounts()) {
      out.push({
        id: b.id,
        kind: "bank",
        code: b.code,
        nameEn: b.nameEn,
        nameAr: b.nameAr,
        bankName: b.bankName || null,
        accountNumber: b.accountNumber || null,
        currency: b.currency,
        balance: b.balance,
        status: b.status,
        movements: b.movements,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      });
    }
  }
  return out;
}

export function getTreasuryAccount(kind: TreasuryKind, id: string): TreasuryAccount | undefined {
  if (kind === "cashbox") {
    const c = getCashboxById(id);
    return c ? listTreasuryAccounts("cashbox").find((a) => a.id === c.id) : undefined;
  }
  const b = getBankAccountById(id);
  return b ? listTreasuryAccounts("bank").find((a) => a.id === b.id) : undefined;
}

/* ─────────────────────────── Treasury snapshot ─────────────────────────── */

export interface CurrencyPair {
  USD: number;
  EGP: number;
}

export interface TreasurySnapshot {
  cash: CurrencyPair;
  bank: CurrencyPair;
  total: CurrencyPair;
  /** Total in EGP at the latest rate; null when USD exists without a rate. */
  totalEgpEquivalent: number | null;
  activeCashboxes: number;
  activeBanks: number;
  missingFx: boolean;
}

export function zeroPair(): CurrencyPair {
  return { USD: 0, EGP: 0 };
}

export function egpEquivalent(pair: CurrencyPair, asOf?: string): number | null {
  if (Math.abs(pair.USD) < 0.005) return pair.EGP;
  const converted = convertUsdToEgp(pair.USD, asOf);
  return converted == null ? null : pair.EGP + converted;
}

export function buildTreasurySnapshot(): TreasurySnapshot {
  const cash = zeroPair();
  const bank = zeroPair();
  let activeCashboxes = 0;
  let activeBanks = 0;
  for (const a of listTreasuryAccounts()) {
    if (a.status !== "active") continue;
    if (a.kind === "cashbox") {
      cash[a.currency] += a.balance;
      activeCashboxes += 1;
    } else {
      bank[a.currency] += a.balance;
      activeBanks += 1;
    }
  }
  const total = { USD: cash.USD + bank.USD, EGP: cash.EGP + bank.EGP };
  const totalEgpEquivalent = egpEquivalent(total);
  return {
    cash,
    bank,
    total,
    totalEgpEquivalent,
    activeCashboxes,
    activeBanks,
    missingFx: totalEgpEquivalent == null,
  };
}

/* ─────────────────────────── Cash flow summary ─────────────────────────── */

export interface CashFlowSummary {
  currency: Currency;
  opening: number;
  collections: number;
  payments: number;
  /** Operating expenses (net of voids). */
  expenses: number;
  financingIn: number;
  financingOut: number;
  adjustmentsIn: number;
  adjustmentsOut: number;
  /** General deposits / withdrawals (TA3-GTM). */
  generalIn: number;
  generalOut: number;
  transferIn: number;
  transferOut: number;
  inflows: number;
  outflows: number;
  net: number;
  closing: number;
  /** Closing balance actually held at period end (from account balances). */
  heldAtEnd: number;
  /** closing === heldAtEnd (formula reconciles with account balances). */
  reconciled: boolean;
  movementCount: number;
}

/** Balance of an account at the start of `fromDay` (before any movement that day). */
export function balanceBefore(account: Pick<TreasuryAccount, "balance" | "movements">, fromDay: string): number {
  const later = account.movements.filter((m) => movementDay(m) >= fromDay).reduce((s, m) => s + m.amount, 0);
  return account.balance - later;
}

/** Balance of an account at the end of `toDay`. */
export function balanceAtEnd(account: Pick<TreasuryAccount, "balance" | "movements">, toDay: string): number {
  const later = account.movements.filter((m) => movementDay(m) > toDay).reduce((s, m) => s + m.amount, 0);
  return account.balance - later;
}

function inPeriod(at: string, period?: DateRangeValue): boolean {
  return !period || isoDateInRange(at, period);
}

export function buildCashFlowSummaries(
  period?: DateRangeValue,
  accounts: readonly TreasuryAccount[] = listTreasuryAccounts(),
): Record<Currency, CashFlowSummary> {
  const vouchers = voucherIndex();
  const from = period ? isoDateString(period.start) : null;
  const to = period ? isoDateString(period.end) : null;
  const make = (currency: Currency): CashFlowSummary => ({
    currency,
    opening: 0,
    collections: 0,
    payments: 0,
    expenses: 0,
    financingIn: 0,
    financingOut: 0,
    adjustmentsIn: 0,
    adjustmentsOut: 0,
    generalIn: 0,
    generalOut: 0,
    transferIn: 0,
    transferOut: 0,
    inflows: 0,
    outflows: 0,
    net: 0,
    closing: 0,
    heldAtEnd: 0,
    reconciled: true,
    movementCount: 0,
  });
  const out: Record<Currency, CashFlowSummary> = { USD: make("USD"), EGP: make("EGP") };

  for (const acct of accounts) {
    const s = out[acct.currency];
    s.opening += from
      ? balanceBefore(acct, from)
      : acct.balance - acct.movements.reduce((t, m) => t + m.amount, 0);
    s.heldAtEnd += to ? balanceAtEnd(acct, to) : acct.balance;
    for (const m of acct.movements) {
      if (!inPeriod(movementDay(m), period)) continue;
      s.movementCount += 1;
      const c = classifyMovement(m, vouchers);
      switch (c.category) {
        case "collection":
          s.collections += c.inflow;
          break;
        case "payment":
          s.payments += c.outflow;
          break;
        case "expense":
          s.expenses += c.outflow;
          break;
        case "financing":
          s.financingIn += c.inflow;
          s.financingOut += c.outflow;
          break;
        case "adjustment":
          s.adjustmentsIn += c.inflow;
          s.adjustmentsOut += c.outflow;
          break;
        case "general":
          s.generalIn += c.inflow;
          s.generalOut += c.outflow;
          break;
        case "transfer":
          if (m.amount > 0) s.transferIn += m.amount;
          else s.transferOut += -m.amount;
          break;
      }
    }
  }

  for (const s of Object.values(out)) {
    s.inflows = s.collections + s.financingIn + s.adjustmentsIn + s.generalIn;
    s.outflows = s.payments + s.expenses + s.financingOut + s.adjustmentsOut + s.generalOut;
    s.net = s.inflows - s.outflows;
    s.closing = s.opening + s.inflows - s.outflows;
    // Transfers only cancel out on the consolidated view; a one-sided transfer
    // (filtered account set) is the only legitimate gap.
    const transferGap = s.transferIn - s.transferOut;
    s.reconciled = Math.abs(s.closing + transferGap - s.heldAtEnd) < 0.01;
  }
  return out;
}

/* ─────────────────────────── Cash flow series ─────────────────────────── */

export type CashFlowGranularity = "day" | "month";

export interface CashFlowSeriesPoint {
  key: string;
  inflows: number;
  outflows: number;
  net: number;
}

export function pickGranularity(period: DateRangeValue): CashFlowGranularity {
  const days = (period.end.getTime() - period.start.getTime()) / 86_400_000;
  return days <= 45 ? "day" : "month";
}

function* periodKeys(period: DateRangeValue, granularity: CashFlowGranularity): Generator<string> {
  const cursor = new Date(period.start.getFullYear(), period.start.getMonth(), granularity === "day" ? period.start.getDate() : 1);
  const end = new Date(period.end.getFullYear(), period.end.getMonth(), period.end.getDate());
  let guard = 0;
  while (cursor <= end && guard < 400) {
    const iso = isoDateString(cursor);
    yield granularity === "day" ? iso : iso.slice(0, 7);
    if (granularity === "day") cursor.setDate(cursor.getDate() + 1);
    else cursor.setMonth(cursor.getMonth() + 1);
    guard += 1;
  }
}

/** Inflows / outflows per bucket for one currency — transfers excluded (TA2-CFM-03-04). */
export function buildCashFlowSeries(
  period: DateRangeValue,
  currency: Currency,
  granularity: CashFlowGranularity = pickGranularity(period),
  accounts: readonly TreasuryAccount[] = listTreasuryAccounts(),
): CashFlowSeriesPoint[] {
  const vouchers = voucherIndex();
  const map = new Map<string, CashFlowSeriesPoint>();
  for (const key of periodKeys(period, granularity)) {
    map.set(key, { key, inflows: 0, outflows: 0, net: 0 });
  }
  for (const acct of accounts) {
    if (acct.currency !== currency) continue;
    for (const m of acct.movements) {
      if (!isoDateInRange(movementDay(m), period)) continue;
      const c = classifyMovement(m, vouchers);
      if (c.category === "transfer") continue;
      const key = granularity === "day" ? movementDay(m) : movementDay(m).slice(0, 7);
      const point = map.get(key);
      if (!point) continue;
      point.inflows += c.inflow;
      point.outflows += c.outflow;
    }
  }
  return [...map.values()].map((p) => ({ ...p, net: p.inflows - p.outflows }));
}

/* ─────────────────────────── Account statement ─────────────────────────── */

export interface StatementLine {
  id: string;
  /** Posting timestamp. */
  at: string;
  /** Business date (document date, else posting day) — AM-41. */
  date: string;
  category: CashFlowCategory;
  amount: number;
  debit: number;
  credit: number;
  balance: number;
  referenceType: CashMovement["referenceType"];
  referenceId: string;
  referenceLabel: string;
  href: string | null;
  noteEn: string;
  noteAr: string;
}

export interface AccountStatement {
  account: TreasuryAccount;
  opening: number;
  closing: number;
  totalIn: number;
  totalOut: number;
  transfersIn: number;
  transfersOut: number;
  lines: StatementLine[];
  /** Movements older than the stored history window (opening derived). */
  derivedOpening: boolean;
}

export function movementHref(m: Pick<CashMovement, "referenceType" | "referenceId">): string | null {
  if (m.referenceType === "receipt-payment") return `/receipts-payments/${encodeURIComponent(m.referenceId)}`;
  if (m.referenceType === "partner-capital") return "/partners";
  if (m.referenceType === "expense") return `/expenses/${encodeURIComponent(m.referenceId)}`;
  if (m.referenceType === "treasury-voucher") return treasuryVoucherDetailsHref(m.referenceId);
  if (m.referenceType === "cheque") return chequeDetailsHref(m.referenceId);
  if (m.referenceType === "transfer" && m.referenceId.startsWith("ttr-")) return treasuryTransferDetailsHref(m.referenceId);
  return null;
}

/** Statement for one account, oldest first with running balance (TA-10-01/02). */
export function buildAccountStatement(account: TreasuryAccount, period?: DateRangeValue): AccountStatement {
  const vouchers = voucherIndex();
  const from = period ? isoDateString(period.start) : null;
  const opening = from
    ? balanceBefore(account, from)
    : account.balance - account.movements.reduce((s, m) => s + m.amount, 0);
  const chronological = [...account.movements]
    .filter((m) => inPeriod(movementDay(m), period))
    .sort(compareMovements);

  let running = opening;
  let totalIn = 0;
  let totalOut = 0;
  let transfersIn = 0;
  let transfersOut = 0;
  const lines = chronological.map((m): StatementLine => {
    running += m.amount;
    const c = classifyMovement(m, vouchers);
    if (c.category === "transfer") {
      if (m.amount > 0) transfersIn += m.amount;
      else transfersOut += -m.amount;
    } else {
      totalIn += c.inflow;
      totalOut += c.outflow;
    }
    return {
      id: m.id,
      at: m.at,
      date: movementDay(m),
      category: c.category,
      amount: m.amount,
      debit: m.amount > 0 ? m.amount : 0,
      credit: m.amount < 0 ? -m.amount : 0,
      balance: running,
      referenceType: m.referenceType,
      referenceId: m.referenceId,
      referenceLabel: c.voucher?.number ?? m.referenceId,
      href: movementHref(m),
      noteEn: m.noteEn,
      noteAr: m.noteAr,
    };
  });

  return {
    account,
    opening,
    closing: running,
    totalIn,
    totalOut,
    transfersIn,
    transfersOut,
    lines,
    // AM-41 / D4: history is no longer capped, so the opening is exact.
    derivedOpening: false,
  };
}

/* ─────────────────────────── Aging ─────────────────────────── */

export const AGING_BUCKETS: readonly ApAgingBucket[] = ["not_due", "d1_30", "d31_60", "d61_90", "d90_plus"];

export interface AgingBucketTotal {
  bucket: ApAgingBucket;
  amount: CurrencyPair;
  count: number;
}

export interface AgingSummary {
  buckets: AgingBucketTotal[];
  total: CurrencyPair;
  overdue: CurrencyPair;
  /** Overdue share of the total, per currency (null when no balance). */
  overdueShare: { USD: number | null; EGP: number | null };
  documents: number;
  parties: number;
}

function summarizeAging(
  rows: readonly { bucket: ApAgingBucket; currency: Currency; outstandingAmount: number; partyId: string }[],
): AgingSummary {
  const buckets = AGING_BUCKETS.map((bucket) => ({ bucket, amount: zeroPair(), count: 0 }));
  const total = zeroPair();
  const overdue = zeroPair();
  const parties = new Set<string>();
  for (const r of rows) {
    const b = buckets.find((x) => x.bucket === r.bucket);
    if (!b) continue;
    b.amount[r.currency] += r.outstandingAmount;
    b.count += 1;
    total[r.currency] += r.outstandingAmount;
    if (r.bucket !== "not_due") overdue[r.currency] += r.outstandingAmount;
    parties.add(r.partyId);
  }
  const share = (c: Currency) => (total[c] > 0.009 ? overdue[c] / total[c] : null);
  return {
    buckets,
    total,
    overdue,
    overdueShare: { USD: share("USD"), EGP: share("EGP") },
    documents: rows.length,
    parties: parties.size,
  };
}

/** Receivables aging as of a date (credit sales; ages from invoice date). */
export function buildArAgingSummary(asOf?: string): AgingSummary {
  return summarizeAging(
    listArAgingRows(asOf).map((r) => ({
      bucket: r.bucket,
      currency: r.currency,
      outstandingAmount: r.outstandingAmount,
      partyId: r.customerId,
    })),
  );
}

/** Payables aging as of a date (posted purchase invoices; ages from due date). */
export function buildApAgingSummary(asOf?: string): AgingSummary {
  return summarizeAging(
    listApAgingRows(asOf).map((r) => ({
      bucket: r.bucket,
      currency: r.currency,
      outstandingAmount: r.outstandingAmount,
      partyId: r.supplierId,
    })),
  );
}

/* ─────────────────────────── Vouchers ─────────────────────────── */

export interface VoucherKpis {
  receipts: CurrencyPair;
  payments: CurrencyPair;
  receiptCount: number;
  paymentCount: number;
  drafts: number;
  draftAmount: CurrencyPair;
  voided: number;
  unallocated: number;
}

export function buildVoucherKpis(period?: DateRangeValue): VoucherKpis {
  const out: VoucherKpis = {
    receipts: zeroPair(),
    payments: zeroPair(),
    receiptCount: 0,
    paymentCount: 0,
    drafts: 0,
    draftAmount: zeroPair(),
    voided: 0,
    unallocated: 0,
  };
  for (const v of listReceiptsPayments()) {
    if (period && !isoDateInRange(v.documentDate, period)) continue;
    if (v.status === "draft") {
      out.drafts += 1;
      out.draftAmount[v.currency] += v.amount;
      continue;
    }
    if (v.status === "void") {
      out.voided += 1;
      continue;
    }
    if (v.type === "receipt") {
      out.receipts[v.currency] += v.amount;
      out.receiptCount += 1;
      if (!v.salesInvoiceId) out.unallocated += 1;
    } else {
      out.payments[v.currency] += v.amount;
      out.paymentCount += 1;
      if (!v.purchaseInvoiceId) out.unallocated += 1;
    }
  }
  return out;
}

/* ─────────────────────────── Voucher lookups ─────────────────────────── */

export interface VoucherParty {
  code: string;
  nameEn: string;
  nameAr: string;
  href: string | null;
}

export function voucherParty(v: Pick<ReceiptPaymentRecord, "partyType" | "partyId">): VoucherParty {
  if (v.partyType === "customer") {
    const c = getCustomerById(v.partyId);
    return c
      ? { code: c.code, nameEn: c.nameEn, nameAr: c.nameAr, href: `/customers/${encodeURIComponent(c.id)}` }
      : { code: v.partyId, nameEn: v.partyId, nameAr: v.partyId, href: null };
  }
  const s = getSupplierById(v.partyId);
  return s
    ? { code: s.code, nameEn: s.nameEn, nameAr: s.nameAr, href: `/suppliers/${encodeURIComponent(s.id)}` }
    : { code: v.partyId, nameEn: v.partyId, nameAr: v.partyId, href: null };
}

export function voucherAccount(
  v: Pick<ReceiptPaymentRecord, "cashboxId" | "bankAccountId">,
): TreasuryAccount | undefined {
  if (v.cashboxId) return getTreasuryAccount("cashbox", v.cashboxId);
  if (v.bankAccountId) return getTreasuryAccount("bank", v.bankAccountId);
  return undefined;
}

export function treasuryAccountHref(a: Pick<TreasuryAccount, "kind" | "id">): string {
  return a.kind === "cashbox" ? `/cashboxes/${encodeURIComponent(a.id)}` : `/bank-accounts/${encodeURIComponent(a.id)}`;
}

/** Most recent movement timestamp on an account (ISO) or null. */
export function lastMovementAt(a: Pick<TreasuryAccount, "movements">): string | null {
  let latest: string | null = null;
  for (const m of a.movements) if (!latest || m.at > latest) latest = m.at;
  return latest;
}

/* ─────────────────────────── Party accounts (TA-10-03 / TA-10-04) ─────────────────────────── */

export type PartyKind = "customers" | "suppliers";

export interface PartyBalance {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  href: string;
  billed: CurrencyPair;
  /** Return credits + settlement discounts (TA3-SDS) — no cash. */
  credits: CurrencyPair;
  /** Posted receipts (customers) or payments (suppliers). */
  settled: CurrencyPair;
  outstanding: CurrencyPair;
  /** Paid beyond dues — display only (refunds out of Annex 01 scope). */
  surplus: CurrencyPair;
}

export interface PartyAgingDoc {
  id: string;
  number: string;
  partyId: string;
  partyCode: string;
  partyNameEn: string;
  partyNameAr: string;
  /** Invoice date (customers) or due date (suppliers). */
  date: string;
  currency: Currency;
  amount: number;
  bucket: ApAgingBucket;
  href: string;
}

export function buildPartyBalances(kind: PartyKind): PartyBalance[] {
  if (kind === "customers") {
    return buildCustomerBalanceRows().map((r) => ({
      id: r.customerId,
      code: r.code,
      nameEn: r.nameEn,
      nameAr: r.nameAr,
      href: `/customers/${encodeURIComponent(r.customerId)}?tab=statement`,
      billed: { USD: r.invoicedUsd, EGP: r.invoicedEgp },
      credits: { USD: r.returnedUsd + r.discountsUsd, EGP: r.returnedEgp + r.discountsEgp },
      settled: { USD: r.receiptsUsd + r.chequesUsd, EGP: r.receiptsEgp + r.chequesEgp },
      outstanding: { USD: Math.max(0, r.outstandingUsd), EGP: Math.max(0, r.outstandingEgp) },
      surplus: { USD: r.creditSurplusUsd, EGP: r.creditSurplusEgp },
    }));
  }
  return buildSupplierBalanceRows().map((r) => ({
    id: r.supplierId,
    code: r.code,
    nameEn: r.nameEn,
    nameAr: r.nameAr,
    href: `/suppliers/${encodeURIComponent(r.supplierId)}?tab=statement`,
    billed: { USD: r.postedInvoicesUsd, EGP: r.postedInvoicesEgp },
    credits: { USD: r.returnCreditsUsd + r.discountsEarnedUsd, EGP: r.returnCreditsEgp + r.discountsEarnedEgp },
    settled: { USD: r.paymentsUsd + r.chequesUsd, EGP: r.paymentsEgp + r.chequesEgp },
    outstanding: { USD: Math.max(0, r.outstandingUsd), EGP: Math.max(0, r.outstandingEgp) },
    // Paid or credited beyond what was billed — a supplier credit balance.
    surplus: {
      USD: Math.max(0, Math.round((r.paymentsUsd + r.chequesUsd + r.returnCreditsUsd + r.discountsEarnedUsd - r.postedInvoicesUsd) * 100) / 100),
      EGP: Math.max(0, Math.round((r.paymentsEgp + r.chequesEgp + r.returnCreditsEgp + r.discountsEarnedEgp - r.postedInvoicesEgp) * 100) / 100),
    },
  }));
}

/** Open documents by age, as of a date (aging is a point-in-time snapshot). */
export function listPartyAgingDocs(kind: PartyKind, asOf?: string): PartyAgingDoc[] {
  if (kind === "customers") {
    return listArAgingRows(asOf).map((r) => ({
      id: r.invoiceId,
      number: r.invoiceNumber,
      partyId: r.customerId,
      partyCode: r.customerCode,
      partyNameEn: r.customerNameEn,
      partyNameAr: r.customerNameAr,
      date: r.invoiceDate,
      currency: r.currency,
      amount: r.outstandingAmount,
      bucket: r.bucket,
      href: `/sales-invoices?si=${encodeURIComponent(r.invoiceId)}`,
    }));
  }
  return listApAgingRows(asOf).map((r) => ({
    id: r.invoiceId,
    number: r.invoiceNumber,
    partyId: r.supplierId,
    partyCode: r.supplierCode,
    partyNameEn: r.supplierNameEn,
    partyNameAr: r.supplierNameAr,
    date: r.dueDate,
    currency: r.currency,
    amount: r.outstandingAmount,
    bucket: r.bucket,
    href: `/purchase-invoices/${encodeURIComponent(r.invoiceId)}`,
  }));
}
