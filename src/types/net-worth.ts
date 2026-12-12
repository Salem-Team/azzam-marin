/** Net-worth snapshot (Annex 03 Module 08 · TA3-NWS). Not an income statement. */

export interface NetWorthCurrencyFigures {
  inventory: number;
  cash: number;
  bank: number;
  receivables: number;
  payables: number;
  /** inventory + cash + bank + receivables − payables */
  netWorth: number;
}

export interface NetWorthFigures {
  usd: NetWorthCurrencyFigures;
  egp: NetWorthCurrencyFigures;
  /** Stock lines (item × warehouse with qty > 0). */
  stockLines: number;
  /** Lines that carry a catalogue cost. */
  pricedLines: number;
  /** pricedLines / stockLines (0–1); 1 when there is no stock. */
  coverage: number;
  /** EGP per USD used for the combined estimate; null without a stored rate. */
  egpPerUsd: number | null;
}

export interface NetWorthSnapshotRecord {
  id: string;
  /** NWS-0001 */
  number: string;
  takenAt: string;
  figures: NetWorthFigures;
  notes: string;
  userId: string;
  userNameEn: string;
  userNameAr: string;
  createdAt: string;
}
