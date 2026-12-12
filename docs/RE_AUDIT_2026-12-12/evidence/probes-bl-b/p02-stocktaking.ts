// AM-32: stocktaking posts counted - live (undoes sales after count); unavailable-baseline lines skipped.
import "@/lib/test-support/install-local-storage";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import * as S from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import * as T from "@/lib/stocktaking-store";
import { createSalesInvoice, postSalesInvoice, __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";

__resetItemsStoreForTests(); __resetWarehousesStoreForTests(INITIAL_WAREHOUSES); S.__resetInventoryStockStoreForTests();
__resetCustomersStoreForTests(INITIAL_CUSTOMERS); __resetSalesInvoicesStoreForTests(); __resetReceiptsPaymentsStoreForTests(); T.__resetStocktakingStoreForTests();
const A = "wh-main"; const IT = "item-001"; const IT2 = "item-002";
S.receiveStock({ warehouseId: A, itemId: IT, qty: 100 });
// Case 1: count 100 (matches), then sale 10 posted after the count, then approve + apply
const s = T.createStocktakingSession({ kind: "periodic", warehouseId: A, scopeMode: "ledger_all" } as any);
const line = s.lines.find((l) => l.itemId === IT)!;
T.setStocktakingLineCount(s.id, line.id, 100);
const inv = createSalesInvoice({ customerId: INITIAL_CUSTOMERS[0]!.id, warehouseId: A, invoiceDate: new Date().toISOString().slice(0, 10), paymentMethod: "credit", currency: "EGP", notes: "", lines: [{ itemId: IT, quantity: "10", unitPrice: "20", discount: "0" }] } as any);
try { postSalesInvoice(inv.id); } catch (e: any) { console.log("post SI err", e.code ?? e.message); }
console.log("live after sale:", S.getStockQty(A, IT));
T.submitStocktakingSession(s.id); T.approveStocktakingSession(s.id);
const applied = T.applyStocktakingSession(s.id);
const l1 = applied.lines.find((l) => l.itemId === IT)!;
console.log("CASE1 approved variance (physical - snapshot) =", 100 - (line.systemQty ?? 0), "| posted adjustmentQty =", l1.applyAdjustmentQty, "| final live =", S.getStockQty(A, IT), "(expected 90 per RT-19: sale after count not undone)");
// Case 2: manual-scope count of an item with no balance row in this warehouse
let s2: any;
try { s2 = T.createStocktakingSession({ kind: "surprise", warehouseId: A, scopeMode: "selected", itemIds: [IT2] } as any); } catch (e: any) { console.log("create s2 err", e.code); }
if (s2) {
  const l2 = s2.lines[0];
  console.log("CASE2 line baseline", l2.baselineSource, "systemQty", l2.systemQty);
  try { T.setStocktakingLineCount(s2.id, l2.id, 7); console.log("  count 7 accepted"); } catch (e: any) { console.log("  count refused:", e.code); }
  try { T.submitStocktakingSession(s2.id); T.approveStocktakingSession(s2.id); const r = T.applyStocktakingSession(s2.id); const rl = r.lines[0]!; console.log("  session status", r.status, "line applyStatus", rl.applyStatus, rl.applyError, "physical", rl.physicalQty, "stock now", S.getStockQty(A, IT2)); } catch (e: any) { console.log("  flow err", e.code ?? e.message); }
}
