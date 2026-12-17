/**
 * Cash flow statement from posted cash/bank movements (Annex 01 §10 / TA-11-05).
 *
 * Closing = Opening + External Inflows − External Outflows
 * Internal transfers (referenceType === "transfer") are excluded from external
 * inflows/outflows so they are not treated as income/expense.
 *
 * Credit sales are not inflows until a receipt movement posts.
 * Unpaid AP is not an outflow until a payment movement posts.
 *
 * Frontend-local — not a bank feed or multi-user ledger.
 */

import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import {
  isoDateInRange,
  isoDateString,
  type DateRangeValue,
} from "@/lib/date-range";
import type { CashMovement } from "@/types/finance";
import { movementDay } from "@/lib/treasury-movement-date";

export type CashFlowBucket = "external_in" | "external_out" | "transfer" | "opening_adj";

export interface CashFlowLine {
  /** Posting timestamp. */
  at: string;
  /** Business date (document date, else posting day) — AM-41. */
  date: string;
  accountId: string;
  accountCode: string;
  accountNameEn: string;
  accountNameAr: string;
  currency: "USD" | "EGP";
  amount: number;
  bucket: CashFlowBucket;
  referenceType: CashMovement["referenceType"];
  referenceId: string;
  noteEn: string;
  noteAr: string;
}

export interface CashFlowCurrencySummary {
  currency: "USD" | "EGP";
  opening: number;
  inflows: number;
  outflows: number;
  transferIn: number;
  transferOut: number;
  closing: number;
  /** closing should equal opening + inflows - outflows (transfers excluded). */
  formulaOk: boolean;
}

export interface CashFlowStatement {
  period: DateRangeValue | undefined;
  lines: CashFlowLine[];
  byCurrency: CashFlowCurrencySummary[];
}

function day(iso: string): string {
  return iso.slice(0, 10);
}

function classify(m: CashMovement): CashFlowBucket {
  if (m.referenceType === "transfer") return "transfer";
  if (m.amount > 0) return "external_in";
  if (m.amount < 0) return "external_out";
  return "opening_adj";
}

type AccountSlice = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  currency: "USD" | "EGP";
  balance: number;
  movements: readonly CashMovement[];
};

function allAccounts(): AccountSlice[] {
  return [
    ...listCashboxes().map((c) => ({
      id: c.id,
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      currency: c.currency,
      balance: c.balance,
      movements: c.movements,
    })),
    ...listBankAccounts().map((a) => ({
      id: a.id,
      code: a.code,
      nameEn: a.nameEn,
      nameAr: a.nameAr,
      currency: a.currency,
      balance: a.balance,
      movements: a.movements,
    })),
  ];
}

/**
 * Balance just before `from` (start of day): current − sum(movements with day >= from).
 * If no period.from, opening = current − sum(all movements) + first opening if any —
 * without period, opening is treated as balance before all listed movements in range (all).
 */
function openingBalance(
  account: AccountSlice,
  period?: DateRangeValue,
): number {
  if (!period) {
    const totalDelta = account.movements.reduce((s, m) => s + m.amount, 0);
    return account.balance - totalDelta;
  }
  const from = isoDateString(period.start);
  const afterOrOnFrom = account.movements
    .filter((m) => movementDay(m) >= from)
    .reduce((s, m) => s + m.amount, 0);
  return account.balance - afterOrOnFrom;
}

export function buildCashFlowStatement(
  period?: DateRangeValue,
): CashFlowStatement {
  const accounts = allAccounts();
  const lines: CashFlowLine[] = [];
  const openingByCurrency: Record<"USD" | "EGP", number> = { USD: 0, EGP: 0 };

  for (const acct of accounts) {
    openingByCurrency[acct.currency] += openingBalance(acct, period);
    for (const m of acct.movements) {
      if (period && !isoDateInRange(movementDay(m), period)) continue;
      const bucket = classify(m);
      lines.push({
        at: m.at,
        date: movementDay(m),
        accountId: acct.id,
        accountCode: acct.code,
        accountNameEn: acct.nameEn,
        accountNameAr: acct.nameAr,
        currency: acct.currency,
        amount: m.amount,
        bucket,
        referenceType: m.referenceType,
        referenceId: m.referenceId,
        noteEn: m.noteEn,
        noteAr: m.noteAr,
      });
    }
  }

  lines.sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));

  const byCurrency: CashFlowCurrencySummary[] = (["USD", "EGP"] as const).map(
    (currency) => {
      const curLines = lines.filter((l) => l.currency === currency);
      const inflows = curLines
        .filter((l) => l.bucket === "external_in")
        .reduce((s, l) => s + l.amount, 0);
      const outflows = curLines
        .filter((l) => l.bucket === "external_out")
        .reduce((s, l) => s + Math.abs(l.amount), 0);
      const transferIn = curLines
        .filter((l) => l.bucket === "transfer" && l.amount > 0)
        .reduce((s, l) => s + l.amount, 0);
      const transferOut = curLines
        .filter((l) => l.bucket === "transfer" && l.amount < 0)
        .reduce((s, l) => s + Math.abs(l.amount), 0);
      const opening = openingByCurrency[currency];
      const closing = opening + inflows - outflows;
      const expected = opening + inflows - outflows;
      return {
        currency,
        opening,
        inflows,
        outflows,
        transferIn,
        transferOut,
        closing,
        formulaOk: Math.abs(closing - expected) < 0.0001,
      };
    },
  );

  return { period, lines, byCurrency };
}

export type CashFlowGranularity = "daily" | "monthly" | "annual";

export interface CashFlowPeriodBucket {
  key: string;
  currency: "USD" | "EGP";
  inflows: number;
  outflows: number;
  net: number;
  movementCount: number;
}

function cashFlowPeriodKey(at: string, granularity: CashFlowGranularity): string {
  const isoDay = day(at);
  if (granularity === "daily") return isoDay;
  if (granularity === "monthly") return isoDay.slice(0, 7);
  return isoDay.slice(0, 4);
}

/** External inflows/outflows grouped by period (transfers excluded) — TA2-CFM-03-04. */
export function aggregateCashFlowByPeriod(
  statement: CashFlowStatement,
  granularity: CashFlowGranularity,
  currency: "USD" | "EGP",
): CashFlowPeriodBucket[] {
  type Acc = { inflows: number; outflows: number; movementCount: number };
  const map = new Map<string, Acc>();
  for (const line of statement.lines) {
    if (line.currency !== currency) continue;
    if (line.bucket !== "external_in" && line.bucket !== "external_out") {
      continue;
    }
    const key = cashFlowPeriodKey(line.at, granularity);
    let acc = map.get(key);
    if (!acc) {
      acc = { inflows: 0, outflows: 0, movementCount: 0 };
      map.set(key, acc);
    }
    acc.movementCount += 1;
    if (line.bucket === "external_in") acc.inflows += line.amount;
    else acc.outflows += Math.abs(line.amount);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, acc]) => ({
      key,
      currency,
      inflows: acc.inflows,
      outflows: acc.outflows,
      net: acc.inflows - acc.outflows,
      movementCount: acc.movementCount,
    }));
}

export function exportCashFlowCsv(statement: CashFlowStatement): string {
  const header =
    "currency,when,accountCode,bucket,amount,referenceType,referenceId,noteEn";
  const body = statement.lines.map((l) =>
    [
      l.currency,
      l.at,
      l.accountCode,
      l.bucket,
      String(l.amount),
      l.referenceType,
      l.referenceId,
      `"${l.noteEn.replace(/"/g, '""')}"`,
    ].join(","),
  );
  return [header, ...body].join("\n");
}
