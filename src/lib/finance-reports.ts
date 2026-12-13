/**
 * Annex financial report selectors (TA-11-05).
 * Derived from posted cash/bank movements, AR/AP aging, and party statements.
 * Frontend-local — not a server GL.
 */

import { listApAgingRows, buildSupplierDerivedStatement } from "@/lib/accounts-payable";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import {
  buildCustomerDerivedStatement,
  listArAgingRows,
} from "@/lib/customer-ar";
import { listCustomers } from "@/lib/customers-store";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { listSuppliers } from "@/lib/suppliers-store";
import type { CashMovement } from "@/types/finance";
import { movementDay } from "@/lib/treasury-movement-date";

export type FinanceReportTab =
  | "snapshot"
  | "cash-flow"
  | "cash-movement"
  | "bank-movement"
  | "ar-aging"
  | "ap-aging"
  | "customer-statement"
  | "supplier-statement";

export interface TreasuryMovementRow {
  accountId: string;
  accountCode: string;
  accountNameEn: string;
  accountNameAr: string;
  currency: "USD" | "EGP";
  movement: CashMovement;
}

function movementInPeriod(
  atIso: string,
  period?: DateRangeValue,
): boolean {
  if (!period) return true;
  return isoDateInRange(atIso, period);
}

export function listCashMovementRows(
  period?: DateRangeValue,
): TreasuryMovementRow[] {
  const rows: TreasuryMovementRow[] = [];
  for (const box of listCashboxes()) {
    for (const m of box.movements) {
      if (!movementInPeriod(movementDay(m), period)) continue;
      rows.push({
        accountId: box.id,
        accountCode: box.code,
        accountNameEn: box.nameEn,
        accountNameAr: box.nameAr,
        currency: box.currency,
        movement: m,
      });
    }
  }
  return rows.sort((a, b) => b.movement.at.localeCompare(a.movement.at));
}

export function listBankMovementRows(
  period?: DateRangeValue,
): TreasuryMovementRow[] {
  const rows: TreasuryMovementRow[] = [];
  for (const acct of listBankAccounts()) {
    for (const m of acct.movements) {
      if (!movementInPeriod(movementDay(m), period)) continue;
      rows.push({
        accountId: acct.id,
        accountCode: acct.code,
        accountNameEn: acct.nameEn,
        accountNameAr: acct.nameAr,
        currency: acct.currency,
        movement: m,
      });
    }
  }
  return rows.sort((a, b) => b.movement.at.localeCompare(a.movement.at));
}

export function exportTreasuryMovementsCsv(
  rows: readonly TreasuryMovementRow[],
): string {
  const header =
    "accountCode,currency,when,referenceType,referenceId,amount,balanceAfter,noteEn";
  const body = rows.map((r) =>
    [
      r.accountCode,
      r.currency,
      r.movement.at,
      r.movement.referenceType,
      r.movement.referenceId,
      String(r.movement.amount),
      String(r.movement.balanceAfter),
      `"${r.movement.noteEn.replace(/"/g, '""')}"`,
    ].join(","),
  );
  return [header, ...body].join("\n");
}

export function exportAgingCsv(
  kind: "ar" | "ap",
  asOfDate?: string,
): string {
  if (kind === "ar") {
    const rows = listArAgingRows(asOfDate);
    const header =
      "invoice,customerCode,customerEn,currency,invoiceDate,outstanding,bucket";
    const body = rows.map((r) =>
      [
        r.invoiceNumber,
        r.customerCode,
        `"${r.customerNameEn.replace(/"/g, '""')}"`,
        r.currency,
        r.invoiceDate,
        String(r.outstandingAmount),
        r.bucket,
      ].join(","),
    );
    return [header, ...body].join("\n");
  }
  const rows = listApAgingRows(asOfDate);
  const header =
    "invoice,supplierCode,supplierEn,currency,dueDate,outstanding,bucket";
  const body = rows.map((r) =>
    [
      r.invoiceNumber,
      r.supplierCode,
      `"${r.supplierNameEn.replace(/"/g, '""')}"`,
      r.currency,
      r.dueDate,
      String(r.outstandingAmount),
      r.bucket,
    ].join(","),
  );
  return [header, ...body].join("\n");
}

export function exportCustomerStatementCsv(customerId: string): string {
  const lines = buildCustomerDerivedStatement(customerId);
  const customer = listCustomers().find((c) => c.id === customerId);
  const header = "date,kind,labelEn,debit,credit,currency,customerCode";
  const body = lines.map((l) =>
    [
      l.date,
      l.kind,
      `"${l.labelEn.replace(/"/g, '""')}"`,
      String(l.debit),
      String(l.credit),
      l.currency,
      customer?.code ?? "",
    ].join(","),
  );
  return [header, ...body].join("\n");
}

export function exportSupplierStatementCsv(
  supplierId: string,
  currency?: "USD" | "EGP",
): string {
  const lines = buildSupplierDerivedStatement(supplierId, currency);
  const supplier = listSuppliers().find((s) => s.id === supplierId);
  const header = "date,kind,labelEn,debit,credit,currency,supplierCode";
  const body = lines.map((l) =>
    [
      l.date,
      l.kind,
      `"${l.labelEn.replace(/"/g, '""')}"`,
      String(l.debit),
      String(l.credit),
      l.currency,
      supplier?.code ?? "",
    ].join(","),
  );
  return [header, ...body].join("\n");
}

export function overdueReceivablesByCurrency(asOfDate?: string): {
  USD: number;
  EGP: number;
} {
  const out = { USD: 0, EGP: 0 };
  for (const r of listArAgingRows(asOfDate)) {
    if (r.bucket === "not_due") continue;
    out[r.currency] += r.outstandingAmount;
  }
  return out;
}

/** @deprecated Prefer overdueReceivablesByCurrency — mixed-currency sum is not a valid USD total. */
export function overdueReceivablesTotal(asOfDate?: string): number {
  const by = overdueReceivablesByCurrency(asOfDate);
  return by.USD;
}

export function overduePayablesByCurrency(asOfDate?: string): {
  USD: number;
  EGP: number;
} {
  const out = { USD: 0, EGP: 0 };
  for (const r of listApAgingRows(asOfDate)) {
    if (r.bucket === "not_due") continue;
    out[r.currency] += r.outstandingAmount;
  }
  return out;
}

/** @deprecated Prefer overduePayablesByCurrency. */
export function overduePayablesTotal(asOfDate?: string): number {
  const by = overduePayablesByCurrency(asOfDate);
  return by.USD;
}
