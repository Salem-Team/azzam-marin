/** Treasury transfer & currency conversion (Annex 03 Module 06 · TA3-TFX). */

export type TreasuryAccountKind = "cashbox" | "bank";
export type TreasuryTransferCurrency = "USD" | "EGP";
export type TreasuryTransferStatus = "posted" | "void";

export interface TreasuryTransferRecord {
  id: string;
  /** TRF-0001 */
  number: string;
  fromKind: TreasuryAccountKind;
  fromId: string;
  fromCurrency: TreasuryTransferCurrency;
  toKind: TreasuryAccountKind;
  toId: string;
  toCurrency: TreasuryTransferCurrency;
  /** Leaves the source account (source currency). */
  amountOut: number;
  /** Reaches the destination account (destination currency). */
  amountIn: number;
  /** EGP per 1 USD — only for a conversion, null for a same-currency transfer. */
  rate: number | null;
  documentDate: string;
  notes: string;
  status: TreasuryTransferStatus;
  postedAt: string;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TreasuryTransferFormValues {
  fromKind: TreasuryAccountKind;
  fromId: string;
  toKind: TreasuryAccountKind;
  toId: string;
  amountOut: string;
  /** Required when the two accounts use different currencies. */
  rate: string;
  documentDate: string;
  notes: string;
}
