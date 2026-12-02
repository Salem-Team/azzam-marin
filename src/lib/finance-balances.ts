/**
 * Party balance projections — derived from catalog + posted documents.
 * Browser-local demo; not server ACID.
 */

import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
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
  receiptsFromVouchers: number;
  receiptsOnRecord: number;
  balance: number;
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
  paymentsOnRecord: number;
  /**
   * AP outstanding = sum of posted invoice outstanding (USD+EGP shown separately;
   * `balance` remains USD-biased for KPI continuity: outstandingUsd).
   */
  balance: number;
  methodNoteEn: string;
  methodNoteAr: string;
}

function postedCustomerReceipts(customerId: string): number {
  return listReceiptsPayments()
    .filter(
      (v) =>
        v.status === "posted" &&
        v.type === "receipt" &&
        v.partyType === "customer" &&
        v.partyId === customerId,
    )
    .reduce((s, v) => s + v.amount, 0);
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

export function buildCustomerBalanceRows(): CustomerBalanceRow[] {
  const invoices = listSalesInvoices().filter((i) => i.status === "posted");
  return listCustomers().map((c) => {
    const invoicedTotal = invoices
      .filter((i) => i.customerId === c.id)
      .reduce((s, i) => s + salesInvoiceTotal(i), 0);
    const receiptsFromVouchers = postedCustomerReceipts(c.id);
    const receiptsOnRecord = c.totalReceipts;
    const balance = invoicedTotal - receiptsFromVouchers;
    return {
      customerId: c.id,
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      invoicedTotal,
      receiptsFromVouchers,
      receiptsOnRecord,
      balance,
      methodNoteEn:
        "AR balance = posted sales invoices − posted receipt vouchers. Customer totalReceipts is shown for cross-check (frontend-local).",
      methodNoteAr:
        "رصيد العملاء = فواتير البيع المرحّلة − سندات القبض المرحّلة. إجمالي المقبوضات على السجل للمقارنة (محلي في المتصفح).",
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
    let outstandingUsd = 0;
    let outstandingEgp = 0;
    for (const inv of supplierInvoices) {
      const total = purchaseInvoiceTotal(inv);
      if (inv.currency === "EGP") {
        postedInvoicesEgp += total;
        outstandingEgp += inv.outstandingAmount;
      } else {
        postedInvoicesUsd += total;
        outstandingUsd += inv.outstandingAmount;
      }
    }
    const paymentsFromVouchers = postedSupplierPayments(s.id);
    const paymentsOnRecord = s.totalPayments;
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
      paymentsOnRecord,
      balance: outstandingUsd,
      methodNoteEn:
        "AP outstanding = posted purchase invoices remaining by currency (balance column shows USD outstanding). PO totals are commitments only — not payables. Seed totalPurchases shown for cross-check.",
      methodNoteAr:
        "المستحقات = فواتير المشتريات المرحّلة المتبقية حسب العملة (عمود الرصيد يعرض مستحقات الدولار). إجمالي أوامر الشراء التزام فقط وليس ذمة. إجمالي المشتريات البذري للمقارنة.",
    };
  });
}

export interface FinanceOverviewKpis {
  cashUsd: number;
  cashEgp: number;
  bankUsd: number;
  bankEgp: number;
  accountsReceivable: number;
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
  const ar = buildCustomerBalanceRows().reduce((s, r) => s + r.balance, 0);
  const ap = buildSupplierBalanceRows().reduce(
    (s, r) => s + Math.max(0, r.outstandingUsd) + Math.max(0, r.outstandingEgp),
    0,
  );
  return {
    cashUsd,
    cashEgp,
    bankUsd,
    bankEgp,
    accountsReceivable: ar,
    accountsPayable: ap,
  };
}
