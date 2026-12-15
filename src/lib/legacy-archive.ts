/**
 * Quick Systems history archive (CR-LEGACY-ARCHIVE-01) — shared types and routes.
 *
 * The archive is a separate, read-only SQLite file built from the legacy export.
 * It never feeds stock, balances or reports: the opening balances imported at
 * cut-over already contain the effect of every archived document.
 */

export const LEGACY_DOC_KINDS = [
  "sale",
  "sale_return",
  "purchase",
  "purchase_return",
  "stock_adjustment",
  "quote",
  "stock_transfer",
  "opening_stock",
  "stock_count",
] as const;

export type LegacyDocKind = (typeof LEGACY_DOC_KINDS)[number];

export type LegacyPartyKind = "customer" | "supplier";

export interface LegacyDoc {
  kind: LegacyDocKind;
  number: number;
  date: string | null;
  time: string | null;
  subtype: string | null;
  partyKind: LegacyPartyKind | null;
  partyId: string | null;
  partyName: string | null;
  warehouse: string | null;
  cashbox: string | null;
  seller: string | null;
  user: string | null;
  payment: string | null;
  total: number;
  lines: number;
  /** Cost of goods (sales invoices and returns only), from Quick Systems' profit table. */
  cost: number | null;
}

export interface LegacyDocLine {
  seq: number;
  itemCode: string | null;
  itemName: string | null;
  brand: string | null;
  unit: string | null;
  qty: number;
  price: number;
  discount: number;
  total: number;
}

export interface LegacyParty {
  partyKind: LegacyPartyKind;
  partyId: string;
  partyName: string;
  entries: number;
  charges: number;
  payments: number;
  balance: number;
  lastDate: string | null;
}

export interface LegacyLedgerRow {
  id: number;
  date: string | null;
  type: string | null;
  ref: string | null;
  charge: number;
  payment: number;
  balance: number;
  method: string | null;
  cashbox: string | null;
  note: string | null;
  user: string | null;
}

export interface LegacyCashRow {
  id: number;
  cashbox: string | null;
  date: string | null;
  time: string | null;
  type: string | null;
  ref: string | null;
  party: string | null;
  amountIn: number;
  amountOut: number;
  user: string | null;
}

export interface LegacyExpenseRow {
  id: number;
  category: string | null;
  description: string | null;
  date: string | null;
  cashbox: string | null;
  amount: number;
}

export interface LegacyMoveRow {
  id: number;
  date: string | null;
  type: string | null;
  ref: string | null;
  itemCode: string | null;
  itemName: string | null;
  warehouse: string | null;
  party: string | null;
  /** Signed: positive into the warehouse, negative out. */
  qty: number;
  price: number;
}

export interface LegacyTransferRow {
  id: number;
  kind: "cashbox" | "partner";
  date: string | null;
  time: string | null;
  source: string | null;
  target: string | null;
  amount: number;
  note: string | null;
}

/** Quick Systems net-worth snapshot: stock + cash + receivables − payables. */
export interface LegacyNetWorthRow {
  id: number;
  date: string | null;
  stock: number;
  cash: number;
  receivables: number;
  payables: number;
  total: number;
}

export interface LegacyPage<T> {
  rows: T[];
  total: number;
  /** Sum of the money column(s) over every matching row, not just this page. */
  sums: Record<string, number>;
}

export interface LegacySummary {
  builtAt: string | null;
  sourceDate: string | null;
  firstDate: string | null;
  lastDate: string | null;
  counts: Record<string, number>;
}

const BASE = "/reports/financial/legacy-archive";

export function legacyArchiveHref(): string {
  return BASE;
}

export function legacyDocHref(kind: LegacyDocKind, number: number | string): string {
  return `${BASE}/doc/${kind}/${encodeURIComponent(String(number))}`;
}

export function legacyStatementHref(partyKind: LegacyPartyKind, partyId: string): string {
  return `${BASE}/statement/${partyKind}/${encodeURIComponent(partyId)}`;
}

export function isLegacyDocKind(value: string): value is LegacyDocKind {
  return (LEGACY_DOC_KINDS as readonly string[]).includes(value);
}

/** Ledger / cash-box movement type (Arabic, as Quick Systems wrote it) → archived document kind. */
export function legacyKindForMovement(type: string | null): LegacyDocKind | null {
  switch (type?.trim()) {
    case "مبيعات":
    case "فاتورة مبيعات":
      return "sale";
    case "مرتجع مبيعات":
      return "sale_return";
    case "فاتورة مشتريات":
      return "purchase";
    case "مرتجع مشتريات":
      return "purchase_return";
    case "تسوية زيادة":
    case "تسوية عجز":
      return "stock_adjustment";
    case "رصيد افتتاحى":
      return "opening_stock";
    case "محول منه":
    case "محول اليه":
      return "stock_transfer";
    default:
      return null;
  }
}
