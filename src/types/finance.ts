export type FinanceAccountStatus = "active" | "inactive";

export type CashMovementReferenceType =
  | "receipt-payment"
  | "adjustment"
  | "transfer"
  /** Partner capital contribution / withdrawal (financing, not operating). */
  | "partner-capital"
  /** Operating expense voucher (Annex 03 TA3-EXP-05) — operating outflow. */
  | "expense"
  /** General treasury deposit / withdrawal (Annex 03 TA3-GTM) — class from its classification. */
  | "treasury-voucher"
  /** Cheque collected (+) / cleared (−) at the bank (Annex 03 TA3-CHQ). */
  | "cheque";

export interface CashMovement {
  id: string;
  /** Posting timestamp (audit). */
  at: string;
  /**
   * Business date of the source document (YYYY-MM-DD). Statements and period
   * filters use it; absent on movements recorded before AM-41.
   */
  documentDate?: string | null;
  /** Signed delta: inflow positive, outflow negative. */
  amount: number;
  balanceAfter: number;
  referenceType: CashMovementReferenceType;
  referenceId: string;
  noteEn: string;
  noteAr: string;
}

export interface CashboxRecord {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  currency: "USD" | "EGP";
  balance: number;
  status: FinanceAccountStatus;
  movements: CashMovement[];
  createdAt: string;
  updatedAt: string;
}

export interface CashboxFormValues {
  code: string;
  nameEn: string;
  nameAr: string;
  currency: "USD" | "EGP";
  status: FinanceAccountStatus;
  /** Optional opening balance applied as the first movement on create. */
  openingBalance?: string;
}

export interface BankAccountRecord {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  bankName: string;
  accountNumber: string;
  currency: "USD" | "EGP";
  balance: number;
  status: FinanceAccountStatus;
  movements: CashMovement[];
  createdAt: string;
  updatedAt: string;
}

export interface BankAccountFormValues {
  code: string;
  nameEn: string;
  nameAr: string;
  bankName: string;
  accountNumber: string;
  currency: "USD" | "EGP";
  status: FinanceAccountStatus;
  /** Optional opening balance applied as the first movement on create. */
  openingBalance?: string;
}

export type ReceiptPaymentType = "receipt" | "payment";
export type ReceiptPaymentPartyType = "customer" | "supplier";
export type ReceiptPaymentStatus = "draft" | "posted" | "void";

export interface ReceiptPaymentRecord {
  id: string;
  number: string;
  type: ReceiptPaymentType;
  partyType: ReceiptPaymentPartyType;
  partyId: string;
  cashboxId: string | null;
  bankAccountId: string | null;
  amount: number;
  currency: "USD" | "EGP";
  status: ReceiptPaymentStatus;
  documentDate: string;
  notes: string;
  /** Optional link to a posted purchase invoice (supplier payments). */
  purchaseInvoiceId: string | null;
  /** Optional link to a posted sales invoice (customer receipts). */
  salesInvoiceId: string | null;
  postedAt: string | null;
  voidedAt: string | null;
  /** Guards party/cash balance reversal on void. */
  partyBalanceApplied: boolean;
  /** Set on a correction: the posted receipt it replaced (now void). */
  amendsId?: string | null;
  /** Set on a receipt that was corrected: the receipt that replaced it. */
  amendedById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptPaymentFormValues {
  type: ReceiptPaymentType;
  partyType: ReceiptPaymentPartyType;
  partyId: string;
  funding: "cashbox" | "bank";
  cashboxId: string;
  bankAccountId: string;
  amount: string;
  currency: "USD" | "EGP";
  documentDate: string;
  notes: string;
  purchaseInvoiceId?: string;
  salesInvoiceId?: string;
}

export interface BankTransferFormValues {
  fromBankAccountId: string;
  toBankAccountId: string;
  amount: string;
  documentDate: string;
  notes: string;
}