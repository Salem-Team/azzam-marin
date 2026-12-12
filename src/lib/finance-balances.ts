/**
 * Party balance projections — derived from catalog + posted documents.
 * Browser-local demo; not server ACID.
 */

import {
  postedDiscountsEarnedByCurrency,
  postedPurchaseInvoiceOutstandingByCurrency,
  postedPurchaseReturnCreditsByCurrency,
} from "@/lib/accounts-payable";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { chequeCreditByCurrency } from "@/lib/cheques-store";
import {
  postedDiscountsAllowedByCurrency,
  postedSalesReturnCreditsForCustomer,
  postedSalesReturnCreditsForCustomerByCurrency,
} from "@/lib/customer-ar";
import { listCustomers } from "@/lib/customers-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { listSalesInvoices } from "@/lib/sales-invoices-store";
import { listSuppliers } from "@/lib/suppliers-store";
import { purchaseOrderTotal } from "@/lib/purchase-orders-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";

export interface CustomerBalanceRow {
  customerId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  invoicedTotal: number;
  invoicedUsd: number;
  invoicedEgp: number;
  returnedCredits: number;
  returnedUsd: number;
  returnedEgp: number;
  receiptsFromVouchers: number;
  receiptsUsd: number;
  receiptsEgp: number;
  receiptsOnRecord: number;
  /** Posted discounts allowed (TA3-SDS-01) — reduce AR, no cash. */
  discountsUsd: number;
  discountsEgp: number;
  /** Received cheques not bounced (TA3-CHQ-02). */
  chequesUsd: number;
  chequesEgp: number;
  /** USD outstanding (primary balance column for KPI continuity). */
  balance: number;
  outstandingUsd: number;
  outstandingEgp: number;
  /**
   * Customer credit surplus when receipts + return credits exceed invoiced
   * (currency-split). Display-only — cash refund of surplus is OUT_OF_SCOPE
   * per Technical Annex §10.3 (balances / dues / statements; no cash-out refund).
   */
  creditSurplusUsd: number;
  creditSurplusEgp: number;
  methodNoteEn: string;
  methodNoteAr: string;
}

export interface SupplierBalanceRow {
  supplierId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  /** Legacy / seed master totalPurchases (may include demo). */
  purchasesOnRecord: number;
  /** Posted purchase invoice totals (all currencies summed only for display note — prefer currency fields). */
  postedInvoicesTotal: number;
  postedInvoicesUsd: number;
  postedInvoicesEgp: number;
  outstandingUsd: number;
  outstandingEgp: number;
  poApprovedTotal: number;
  paymentsFromVouchers: number;
  paymentsUsd: number;
  paymentsEgp: number;
  paymentsOnRecord: number;
  /** Posted purchase-return credits (TA3-PRT-04). */
  returnCreditsUsd: number;
  returnCreditsEgp: number;
  /** Posted discounts earned (TA3-SDS-02) — reduce AP, no cash. */
  discountsEarnedUsd: number;
  discountsEarnedEgp: number;
  /** Issued cheques not cancelled (TA3-CHQ-03). */
  chequesUsd: number;
  chequesEgp: number;
  /**
   * AP outstanding = sum of posted invoice outstanding (USD+EGP shown separately;
   * `balance` remains USD-biased for KPI continuity: outstandingUsd).
   */
  balance: number;
  methodNoteEn: string;
  methodNoteAr: string;
}

function isActiveCustomerReceipt(v: {
  status: string;
  type: string;
  partyType: string;
  partyId: string;
  salesInvoiceId?: string | null;
}): boolean {
  if (v.status !== "posted") return false;
  if (v.type !== "receipt" || v.partyType !== "customer") return false;
  if (v.salesInvoiceId) {
    const inv = listSalesInvoices().find((i) => i.id === v.salesInvoiceId);
    if (!inv || inv.status === "cancelled") return false;
  }
  return true;
}

function postedCustomerReceipts(customerId: string): number {
  return listReceiptsPayments()
    .filter((v) => isActiveCustomerReceipt(v) && v.partyId === customerId)
    .reduce((s, v) => s + v.amount, 0);
}

function postedCustomerReceiptsByCurrency(customerId: string): {
  USD: number;
  EGP: number;
} {
  const out = { USD: 0, EGP: 0 };
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    if (v.type !== "receipt" || v.partyType !== "customer") continue;
    if (v.partyId !== customerId) continue;
    if (v.salesInvoiceId) {
      const inv = listSalesInvoices().find((i) => i.id === v.salesInvoiceId);
      if (!inv || inv.status === "cancelled") continue;
    }
    out[v.currency] += v.amount;
  }
  return out;
}

function postedSupplierPayments(supplierId: string): number {
  return listReceiptsPayments()
    .filter(
      (v) =>
        v.status === "posted" &&
        v.type === "payment" &&
        v.partyType === "supplier" &&
        v.partyId === supplierId,
    )
    .reduce((s, v) => s + v.amount, 0);
}

function postedSupplierPaymentsByCurrency(supplierId: string): {
  USD: number;
  EGP: number;
} {
  const out = { USD: 0, EGP: 0 };
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    if (v.type !== "payment" || v.partyType !== "supplier") continue;
    if (v.partyId !== supplierId) continue;
    out[v.currency] += v.amount;
  }
  return out;
}

export function buildCustomerBalanceRows(): CustomerBalanceRow[] {
  const invoices = listSalesInvoices().filter((i) => i.status === "posted");
  return listCustomers().map((c) => {
    let invoicedUsd = 0;
    let invoicedEgp = 0;
    for (const i of invoices) {
      if (i.customerId !== c.id) continue;
      const total = salesInvoiceTotal(i);
      if (i.currency === "EGP") invoicedEgp += total;
      else invoicedUsd += total;
    }
    const invoicedTotal = invoicedUsd + invoicedEgp;
    const returnedCredits = postedSalesReturnCreditsForCustomer(c.id);
    const returnedByCur = postedSalesReturnCreditsForCustomerByCurrency(c.id);
    const receiptsByCur = postedCustomerReceiptsByCurrency(c.id);
    const receiptsFromVouchers = postedCustomerReceipts(c.id);
    const receiptsOnRecord = c.totalReceipts;
    const returnedUsd = returnedByCur.USD;
    const returnedEgp = returnedByCur.EGP;
    const discountsBy = postedDiscountsAllowedByCurrency(c.id);
    const chequesBy = chequeCreditByCurrency("received", c.id);
    const netUsd = invoicedUsd - returnedUsd - receiptsByCur.USD - discountsBy.USD - chequesBy.USD;
    const netEgp = invoicedEgp - returnedEgp - receiptsByCur.EGP - discountsBy.EGP - chequesBy.EGP;
    const outstandingUsd = Math.max(0, netUsd);
    const outstandingEgp = Math.max(0, netEgp);
    const creditSurplusUsd = Math.max(0, -netUsd);
    const creditSurplusEgp = Math.max(0, -netEgp);
    const balance = outstandingUsd;
    return {
      customerId: c.id,
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      invoicedTotal,
      invoicedUsd,
      invoicedEgp,
      returnedCredits,
      returnedUsd,
      returnedEgp,
      receiptsFromVouchers,
      receiptsUsd: receiptsByCur.USD,
      receiptsEgp: receiptsByCur.EGP,
      receiptsOnRecord,
      discountsUsd: discountsBy.USD,
      discountsEgp: discountsBy.EGP,
      chequesUsd: chequesBy.USD,
      chequesEgp: chequesBy.EGP,
      balance,
      outstandingUsd,
      outstandingEgp,
      creditSurplusUsd,
      creditSurplusEgp,
      methodNoteEn:
        "AR outstanding = max(0, posted invoices − return credits − receipts − discounts allowed − received cheques not bounced). Credit surplus (if any) is shown separately — cash refund of surplus is not in Annex §10.3 scope (frontend-local).",
      methodNoteAr:
        "المستحق = max(0، فواتير − ائتمان مرتجعات − مقبوضات − خصم مسموح به − شيكات مستلمة غير مرتدة). فائض الائتمان (إن وُجد) يُعرض منفصلاً — رد نقدي للفائض خارج نطاق الملحق §10.3 (محلي).",
    };
  });
}

export function buildSupplierBalanceRows(): SupplierBalanceRow[] {
  const orders = listPurchaseOrders().filter(
    (o) =>
      o.status === "approved" ||
      o.status === "partially_received" ||
      o.status === "received",
  );
  const postedInvoices = listPurchaseInvoices().filter(
    (i) => i.status === "posted",
  );
  return listSuppliers().map((s) => {
    const poApprovedTotal = orders
      .filter((o) => o.supplierId === s.id)
      .reduce((sum, o) => sum + purchaseOrderTotal(o), 0);
    const supplierInvoices = postedInvoices.filter(
      (i) => i.supplierId === s.id,
    );
    let postedInvoicesUsd = 0;
    let postedInvoicesEgp = 0;
    for (const inv of supplierInvoices) {
      const total = purchaseInvoiceTotal(inv);
      if (inv.currency === "EGP") postedInvoicesEgp += total;
      else postedInvoicesUsd += total;
    }
    const apOut = postedPurchaseInvoiceOutstandingByCurrency(s.id);
    const outstandingUsd = apOut.USD;
    const outstandingEgp = apOut.EGP;
    const paymentsByCur = postedSupplierPaymentsByCurrency(s.id);
    const paymentsFromVouchers = postedSupplierPayments(s.id);
    const paymentsOnRecord = s.totalPayments;
    const returnCredits = postedPurchaseReturnCreditsByCurrency(s.id);
    const discountsEarned = postedDiscountsEarnedByCurrency(s.id);
    const chequesIssued = chequeCreditByCurrency("issued", s.id);
    return {
      supplierId: s.id,
      code: s.code,
      nameEn: s.nameEn,
      nameAr: s.nameAr,
      purchasesOnRecord: s.totalPurchases,
      postedInvoicesTotal: postedInvoicesUsd + postedInvoicesEgp,
      postedInvoicesUsd,
      postedInvoicesEgp,
      outstandingUsd,
      outstandingEgp,
      poApprovedTotal,
      paymentsFromVouchers,
      paymentsUsd: paymentsByCur.USD,
      paymentsEgp: paymentsByCur.EGP,
      paymentsOnRecord,
      returnCreditsUsd: returnCredits.USD,
      returnCreditsEgp: returnCredits.EGP,
      discountsEarnedUsd: discountsEarned.USD,
      discountsEarnedEgp: discountsEarned.EGP,
      chequesUsd: chequesIssued.USD,
      chequesEgp: chequesIssued.EGP,
      balance: outstandingUsd,
      methodNoteEn:
        "Balance = AP aging (invoice total − linked payments − FIFO unallocated same-currency payments). Invoice “linked outstanding” ignores unallocated FIFO. PO totals are commitments only — not payables.",
      methodNoteAr:
        "الرصيد = أعمار الذمم (إجمالي الفاتورة − المدفوعات المرتبطة − مدفوعات غير مخصصة بنفس العملة بأسلوب FIFO). «المتبقي المرتبط» على الفاتورة لا يخصم FIFO غير المخصص. إجمالي أوامر الشراء التزام فقط وليس ذمة.",
    };
  });
}

export interface FinanceOverviewKpis {
  cashUsd: number;
  cashEgp: number;
  bankUsd: number;
  bankEgp: number;
  /** USD AR outstanding only — never a blended multi-currency sum. */
  accountsReceivableUsd: number;
  accountsReceivableEgp: number;
  accountsPayableUsd: number;
  accountsPayableEgp: number;
  /**
   * @deprecated Prefer currency-split fields. Kept as USD AR for legacy callers.
   */
  accountsReceivable: number;
  /** @deprecated Prefer currency-split fields. Kept as USD AP for legacy callers. */
  accountsPayable: number;
}

export function buildFinanceOverviewKpis(): FinanceOverviewKpis {
  let cashUsd = 0;
  let cashEgp = 0;
  for (const c of listCashboxes()) {
    if (c.status !== "active") continue;
    if (c.currency === "EGP") cashEgp += c.balance;
    else cashUsd += c.balance;
  }
  let bankUsd = 0;
  let bankEgp = 0;
  for (const b of listBankAccounts()) {
    if (b.status !== "active") continue;
    if (b.currency === "EGP") bankEgp += b.balance;
    else bankUsd += b.balance;
  }
  const customerRows = buildCustomerBalanceRows();
  const supplierRows = buildSupplierBalanceRows();
  const accountsReceivableUsd = customerRows.reduce(
    (s, r) => s + r.outstandingUsd,
    0,
  );
  const accountsReceivableEgp = customerRows.reduce(
    (s, r) => s + r.outstandingEgp,
    0,
  );
  const accountsPayableUsd = supplierRows.reduce(
    (s, r) => s + Math.max(0, r.outstandingUsd),
    0,
  );
  const accountsPayableEgp = supplierRows.reduce(
    (s, r) => s + Math.max(0, r.outstandingEgp),
    0,
  );
  return {
    cashUsd,
    cashEgp,
    bankUsd,
    bankEgp,
    accountsReceivableUsd,
    accountsReceivableEgp,
    accountsPayableUsd,
    accountsPayableEgp,
    accountsReceivable: accountsReceivableUsd,
    accountsPayable: accountsPayableUsd,
  };
}
