// NEW invariant N3 (AM-59): money is stored rounded to minor units (2 dp) and stored settlement equals displayed total;
// operationId reuse with different content must not silently return another item's movement.
import { setup, inv, line } from "@/lib/test-support/finance-fixture";
import * as si from "@/lib/sales-invoices-store";
import * as sr from "@/lib/sales-returns-store";
import * as st from "@/lib/inventory-stock-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { listArAgingRows } from "@/lib/customer-ar";

const c = setup({ cashUsd: 1000 });
const out: Record<string, unknown> = {};
const is2dp = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-9 && String(n).split(".")[1]?.length !== undefined ? (String(n).split(".")[1]!.length <= 2) : Number.isInteger(n * 100);
// 1) cash invoice: 3 x 0.1 → expected stored total 0.30, settlement 0.30
const a = si.createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 3, 0.1)] } as never));
try { si.postSalesInvoice(a.id); } catch (e) { out.postErr = (e as Error).message; }
const stored = (JSON.parse(localStorage.getItem("azzam-marine:sales-invoices:v1")!).records as Array<{ id: string; lines: Array<{ quantity: number; unitPrice: number }>; outstandingAmount?: number }>).find((x) => x.id === a.id)!;
const total = si.salesInvoiceTotal(si.getSalesInvoiceById(a.id)!);
const rcpt = listReceiptsPayments().find((v) => (v as { salesInvoiceId?: string }).salesInvoiceId === a.id) as { amount: number } | undefined;
out.cash_3x0_1 = { expectedTotal: 0.3, computedTotal: total, totalIs2dp: is2dp(total), settlementAmount: rcpt?.amount ?? null, settlementIs2dp: rcpt ? is2dp(rcpt.amount) : null, storedOutstanding: stored.outstandingAmount };
// 2) credit invoice 151 incl. line qty 3 @ 70/3; return 1 of 3 → expected credit 23.33 and AR reduced by exactly 23.33
const b = si.createSalesInvoice(inv(c, { lines: [line(c.itemB, 3, 23.3333)] }));
si.postSalesInvoice(b.id);
const arOf = () => listArAgingRows("2026-12-31").filter((x) => x.invoiceId === b.id).reduce((t, x) => t + x.outstandingAmount, 0);
const arBefore = arOf();
const r = sr.createSalesReturn({ invoiceId: b.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "defect", notes: "", lines: [{ itemId: c.itemB, quantity: "1", condition: "sellable" }] } as never);
sr.postSalesReturn(r.id);
const arAfter = arOf();
const sampleRow = listArAgingRows("2026-12-31").find((x) => x.invoiceId === b.id);
const credit = sr.salesReturnFinancialCredit(sr.getSalesReturnById(r.id)!);
out.return_1_of_3 = { invoiceTotal: si.salesInvoiceTotal(si.getSalesInvoiceById(b.id)!), creditStoredOrComputed: credit, arDelta: +(arBefore - arAfter).toPrecision(12), arBalanceAfter: arAfter, arIs2dp: is2dp(arAfter), creditEqualsArDelta: Math.abs(credit.amount - (arBefore - arAfter)) < 1e-9, arRowKeys: sampleRow ? Object.keys(sampleRow) : null, arBefore };
// 3) operationId reuse with a different item
const m1 = st.receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 1, reason: "op", operationId: "op-1" });
let m2r: string; let m2: st.StockMovement | null = null;
try { m2 = st.receiveStock({ warehouseId: c.wh, itemId: c.itemB, qty: 5, reason: "op", operationId: "op-1" }); m2r = "returned"; } catch (e) { m2r = "threw:" + (e as Error).message; }
out.operationIdReuse = { result: m2r, returnedMovementItem: m2?.itemId ?? null, sameAsFirst: m2?.id === m1.id, itemBReceived: false };
console.log(JSON.stringify(out, null, 1));
setTimeout(() => process.exit(0), 50);
