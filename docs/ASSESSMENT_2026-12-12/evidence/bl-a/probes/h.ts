// Shared probe harness (audit BL-A). Imports the frozen snapshot via @/ aliases (tsx run from snap/).
import "@/lib/test-support/install-local-storage";
import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import { __resetInventoryStockStoreForTests, receiveStock } from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests, __applyCashboxMovement } from "@/lib/cashboxes-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import { __resetWarehousesStoreForTests, createWarehouse } from "@/lib/warehouses-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetPurchaseOrdersStoreForTests } from "@/lib/purchase-orders-store";
import { __resetGoodsReceiptsStoreForTests } from "@/lib/goods-receipts-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import { __resetImportCostsStoreForTests } from "@/lib/import-costs-store";
import { __resetPartnersCapitalStoreForTests } from "@/lib/partners-capital-store";
import { __resetItemSupplierStoreForTests } from "@/lib/item-suppliers-store";
import { __resetPriceHistoryStoreForTests } from "@/lib/price-history-store";
import { __resetQuotationsStoreForTests } from "@/lib/quotations-store";
import type { SupplierRecord } from "@/types/supplier";
import type { SalesInvoiceFormValues } from "@/types/sales";

export const results: Array<{ id: string; check: string; expected: unknown; actual: unknown; pass: boolean }> = [];
export function check(id: string, check: string, expected: unknown, actual: unknown, tol = 0.005) {
  let pass: boolean;
  if (typeof expected === "number" && typeof actual === "number") pass = Math.abs(expected - actual) <= tol;
  else if (expected === "throw:*") pass = typeof actual === "string" && actual.startsWith("throw");
  else pass = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({ id, check, expected, actual, pass });
  console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${check} :: expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`);
}
export function tryCode(fn: () => unknown): string {
  try { fn(); return "ok"; } catch (e: any) { return `throw:${e?.code ?? e?.message}`; }
}

export function supplierRec(id: string, code: string): SupplierRecord {
  return {
    id, code, origin: "user", nameEn: `Sup ${code}`, nameAr: `مورد ${code}`, countryCode: "EG",
    category: "spareParts", taxId: "", phone: "", email: "", whatsapp: "",
    bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" },
    status: "active", totalPurchases: 0, totalPayments: 0, balance: 0, lastTransactionDate: "2026-01-01",
    purchaseOrderIds: [], purchaseIds: [], paymentIds: [],
  } as SupplierRecord;
}

export interface Ctx { wh: string; itemA: string; itemB: string; itemC: string; cust: string; cust2: string; sup: string; sup2: string }

export function setup(opts: { cashUsd?: number; cashEgp?: number } = {}): Ctx {
  localStorage.clear();
  __resetClientActivityStoreForTests();
  __resetItemsStoreForTests([]);
  __resetWarehousesStoreForTests([]);
  __resetInventoryStockStoreForTests();
  __resetSalesInvoicesStoreForTests();
  __resetSalesReturnsStoreForTests();
  __resetReceiptsPaymentsStoreForTests();
  __resetCashboxesStoreForTests();
  __resetBankAccountsStoreForTests();
  __resetCustomersStoreForTests(INITIAL_CUSTOMERS);
  __resetSuppliersStoreForTests([supplierRec("sup-a", "SUP-A"), supplierRec("sup-b", "SUP-B")]);
  __resetPurchaseInvoicesStoreForTests();
  __resetPurchaseOrdersStoreForTests([]);
  __resetGoodsReceiptsStoreForTests();
  __resetExchangeRatesStoreForTests(); // seed: 48.5 EGP/USD effective 2026-01-01
  __resetImportShipmentsStoreForTests();
  __resetImportCostsStoreForTests();
  __resetPartnersCapitalStoreForTests();
  __resetItemSupplierStoreForTests();
  __resetPriceHistoryStoreForTests();
  __resetQuotationsStoreForTests();
  const wh = createWarehouse({ code: "WH-P", nameEn: "Probe WH", nameAr: "مخزن", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "" } as any).id;
  const mk = (code: string, cost: string) => createItem({ ...EMPTY_ITEM_FORM, itemCode: code, nameEn: code, nameAr: code, itemType: "spare_part", unitOfMeasure: "pcs", minStock: "1", costUsd: cost, status: "active" } as any).id;
  const itemA = mk("ITM-A", "10");
  const itemB = mk("ITM-B", "20");
  const itemC = mk("ITM-C", "5");
  for (const it of [itemA, itemB, itemC]) receiveStock({ warehouseId: wh, itemId: it, qty: 100, reason: "seed" });
  if (opts.cashUsd) __applyCashboxMovement("cb-main", opts.cashUsd, "open", "open", "open");
  if (opts.cashEgp) __applyCashboxMovement("cb-egp", opts.cashEgp, "open", "open", "open");
  return { wh, itemA, itemB, itemC, cust: INITIAL_CUSTOMERS[0]!.id, cust2: INITIAL_CUSTOMERS[1]!.id, sup: "sup-a", sup2: "sup-b" };
}

export function inv(c: Ctx, o: Partial<SalesInvoiceFormValues> & { lines: SalesInvoiceFormValues["lines"] }): SalesInvoiceFormValues {
  return { customerId: c.cust, warehouseId: c.wh, invoiceDate: "2026-02-10", paymentMethod: "credit", currency: "USD", notes: "", ...o };
}
export function line(itemId: string, qty: number, price: number, discount = 0) {
  return { itemId, quantity: String(qty), unitPrice: String(price), discount: String(discount) };
}
export function rcpt(c: Ctx, amount: number, o: Record<string, unknown> = {}) {
  return { type: "receipt" as const, partyType: "customer" as const, partyId: c.cust, funding: "cashbox" as const, cashboxId: "cb-main", bankAccountId: "", amount: String(amount), currency: "USD" as const, documentDate: "2026-02-15", notes: "", ...o } as any;
}
export function pay(c: Ctx, amount: number, o: Record<string, unknown> = {}) {
  return { type: "payment" as const, partyType: "supplier" as const, partyId: c.sup, funding: "cashbox" as const, cashboxId: "cb-main", bankAccountId: "", amount: String(amount), currency: "USD" as const, documentDate: "2026-02-15", notes: "", ...o } as any;
}
export function directPi(c: Ctx, o: Record<string, unknown> & { lines: Array<{ itemId: string; quantity: string; unitPrice: string }> }) {
  return { supplierId: c.sup, warehouseId: c.wh, supplierInvoiceNumber: "", invoiceDate: "2026-02-05", dueDate: "2026-03-05", currency: "USD", notes: "", paymentMethod: "credit", ...o } as any;
}
export function summary() {
  const f = results.filter((r) => !r.pass).length;
  console.log(`\nSUMMARY: ${results.length - f}/${results.length} pass, ${f} fail`);
}
