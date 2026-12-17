/**
 * TA2-FYC-* — Operational fiscal close snapshots (no double-entry GL).
 * Opening balances carry forward supported subledger totals only.
 */

import type { ActivityActorSnapshot } from "@/lib/activity-actor";

export type FiscalReconciliationStatus = "captured" | "partial";

export interface FiscalCurrencyPair {
  usd: number;
  egp: number;
}

export interface FiscalClosingSnapshot {
  capturedAt: string;
  /** Day the stock figures are taken as of (YYYY-MM-DD). Older snapshots lack it. */
  asOfDate?: string;
  inventory: {
    totalValueEgp: number | null;
    totalValueUsd: number | null;
    totalQty: number;
    lineCount: number;
    valuationNoteEn: string;
    valuationNoteAr: string;
  };
  cash: FiscalCurrencyPair;
  bank: FiscalCurrencyPair;
  receivables: FiscalCurrencyPair & { partyCount: number };
  payables: FiscalCurrencyPair & { partyCount: number };
  partnerCapitalTotal: number;
  /** Honest limits — not a statutory P&L / retained earnings posting */
  profitLossNoteEn: string;
  profitLossNoteAr: string;
  reconciliationStatus: FiscalReconciliationStatus;
}

export interface FiscalCloseRecord {
  id: string;
  fiscalYearId: string;
  fiscalYearCode: string;
  closingDate: string;
  closedAt: string;
  closedBy: ActivityActorSnapshot;
  snapshot: FiscalClosingSnapshot;
  /** Append-only — prior closes retained for history */
  status: "closed";
}

export interface FiscalOpeningBalanceRecord {
  id: string;
  fiscalYearId: string;
  fiscalYearCode: string;
  sourceCloseId: string;
  createdAt: string;
  createdBy: ActivityActorSnapshot;
  balances: FiscalClosingSnapshot;
  verified: boolean;
}