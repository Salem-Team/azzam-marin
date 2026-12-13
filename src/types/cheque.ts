/** Cheques register (Annex 03 Module 05 · TA3-CHQ). Browser-local tracking, no bank feed. */

export type ChequeDirection = "received" | "issued";
export type ChequeCurrency = "USD" | "EGP";

/** Received: received → deposited → collected | bounced. Issued: issued → cleared | cancelled. */
export type ChequeStatus = "received" | "deposited" | "collected" | "bounced" | "issued" | "cleared" | "cancelled";

export interface ChequeRecord {
  id: string;
  /** Internal register number (CHR-… / CHI-…). */
  number: string;
  direction: ChequeDirection;
  /** Number printed on the cheque. */
  chequeNumber: string;
  /** Customer (received) or supplier (issued). */
  partyId: string;
  /** Bank the cheque is drawn on (received: drawer's bank, free text). */
  drawerBank: string;
  /** Our bank account — deposit target (received) or drawn account (issued). */
  bankAccountId: string | null;
  amount: number;
  currency: ChequeCurrency;
  /** Date written on the cheque. */
  issueDate: string;
  dueDate: string;
  /** Date it was received from / handed to the party — balance effect date. */
  documentDate: string;
  /** Business date of collection / bounce / clearing / cancellation. */
  closedOn: string | null;
  status: ChequeStatus;
  notes: string;
  depositedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChequeFormValues {
  direction: ChequeDirection;
  chequeNumber: string;
  partyId: string;
  drawerBank: string;
  bankAccountId: string;
  amount: string;
  currency: ChequeCurrency;
  issueDate: string;
  dueDate: string;
  documentDate: string;
  notes: string;
}
