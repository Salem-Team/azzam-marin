/** Operating expenses (Annex 03 Module 01 · TA3-EXP). Browser-local, not a GL. */

export type ExpenseCurrency = "USD" | "EGP";
export type ExpenseStatus = "draft" | "posted" | "void";
export type ExpenseFunding = "cashbox" | "bank";

/** TA3-EXP-01 — expense types master. */
export interface ExpenseTypeRecord {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseTypeFormValues {
  nameEn: string;
  nameAr: string;
  active: boolean;
}

/** TA3-EXP-02 — expense voucher. */
export interface ExpenseRecord {
  id: string;
  number: string;
  expenseTypeId: string;
  amount: number;
  currency: ExpenseCurrency;
  cashboxId: string | null;
  bankAccountId: string | null;
  payee: string;
  documentDate: string;
  notes: string;
  status: ExpenseStatus;
  postedAt: string | null;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseFormValues {
  expenseTypeId: string;
  amount: string;
  currency: ExpenseCurrency;
  funding: ExpenseFunding;
  cashboxId: string;
  bankAccountId: string;
  payee: string;
  documentDate: string;
  notes: string;
}
