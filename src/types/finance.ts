export type FinanceAccountStatus = "active" | "inactive";

export type CashMovementReferenceType = "receipt-payment" | "adjustment";

export interface CashMovement {
  id: string;
  at: string;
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
  postedAt: string | null;
  voidedAt: string | null;
  /** Guards party/cash balance reversal on void. */
  partyBalanceApplied: boolean;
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
}