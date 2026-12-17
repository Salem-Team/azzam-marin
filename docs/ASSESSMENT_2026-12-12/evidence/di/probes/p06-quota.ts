// AM-52 probe: write/quota failures and multi-store posting atomicity. FAIL env selects which key throws QuotaExceededError.
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const realSet = raw.setItem.bind(raw);
let failKeys = new Set<string>();
raw.setItem = (k: string, v: string) => { if (failKeys.has(k)) { const e = new Error("QuotaExceededError"); e.name = "QuotaExceededError"; throw e; } realSet(k, v); };
const stored = (k: string) => { try { return JSON.parse(raw.getItem(k)!); } catch { return null; } };
(async () => {
  const { EMPTY_ITEM_FORM } = await import("@/lib/items/item-validation");
  const items = await import("@/lib/items-store");
  const wh = await import("@/lib/warehouses-store");
  const stock = await import("@/lib/inventory-stock-store");
  const si = await import("@/lib/sales-invoices-store");
  const cust = await import("@/lib/customers-store");
  const q = await import("@/lib/quotations-store");
  const sup = await import("@/lib/suppliers-store");
  const out: Record<string, unknown> = {};
  const w = wh.createWarehouse({ ...wh.EMPTY_WAREHOUSE_FORM, nameEn: "Q WH", nameAr: "م", kind: "main" });
  const it = items.createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-QTA", nameEn: "Quota part", nameAr: "ق", itemType: "spare_part", unitOfMeasure: "pcs", costUsd: "10", sellUsd: "25" });
  stock.receiveStock({ warehouseId: w.id, itemId: it.id, qty: 10, reason: "seed" });
  const c = cust.listCustomers()[0]!;
  const mk = () => si.createSalesInvoice({ customerId: c.id, warehouseId: w.id, invoiceDate: "2026-12-01", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: it.id, quantity: "4", unitPrice: "25", discount: "0" }] } as never);

  // A) stock ledger write fails during posting
  const inv1 = mk();
  failKeys = new Set(["azzam-marine:warehouse-stock:v1"]);
  let r1: string; try { si.postSalesInvoice(inv1.id); r1 = "returned OK"; } catch (e) { r1 = "threw:" + (e as Error).message; }
  failKeys = new Set();
  const sInv1 = (stored("azzam-marine:sales-invoices:v1").records as Array<{ id: string; status: string }>).find((x) => x.id === inv1.id)!;
  const stQty = (stored("azzam-marine:warehouse-stock:v1").balances as Array<{ itemId: string; qty: number }>).find((b) => b.itemId === it.id)?.qty;
  out.A_stockWriteFails = { postResult: r1, inMemoryStatus: si.getSalesInvoiceById(inv1.id)!.status, storedStatus: sInv1.status, inMemoryQty: stock.getStockQty(w.id, it.id), storedQty: stQty, consistentAfterReload: (sInv1.status === "posted") === (stQty === 6) };

  // B) invoice write fails during posting (stock write OK)
  const inv2 = mk();
  failKeys = new Set(["azzam-marine:sales-invoices:v1"]);
  let r2: string; try { si.postSalesInvoice(inv2.id); r2 = "returned OK"; } catch (e) { r2 = "threw:" + (e as Error).message; }
  failKeys = new Set();
  const sInv2 = (stored("azzam-marine:sales-invoices:v1").records as Array<{ id: string; status: string }>).find((x) => x.id === inv2.id);
  const stQty2 = (stored("azzam-marine:warehouse-stock:v1").balances as Array<{ itemId: string; qty: number }>).find((b) => b.itemId === it.id)?.qty;
  out.B_invoiceWriteFails = { postResult: r2, inMemoryStatus: si.getSalesInvoiceById(inv2.id)!.status, storedStatus: sInv2?.status ?? "absent", inMemoryQty: stock.getStockQty(w.id, it.id), storedQty: stQty2 };

  // C) quotation delete with quota failure: UI says deleted, storage keeps it
  const qt = q.createQuotation({ customerId: c.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: it.id, quantity: "1", unitPrice: "10", discount: "0" }] });
  failKeys = new Set(["azzam-marine:quotations:v1"]);
  let r3: string; try { q.deleteQuotation(qt.id); r3 = "returned OK"; } catch (e) { r3 = "threw:" + (e as Error).message; }
  failKeys = new Set();
  out.C_quotationDeleteWriteFails = { result: r3, inMemoryPresent: q.listQuotations().some((x) => x.id === qt.id), storedPresent: (stored("azzam-marine:quotations:v1").records as Array<{ id: string }>).some((x) => x.id === qt.id) };
  // C2) quotation create with quota failure
  failKeys = new Set(["azzam-marine:quotations:v1"]);
  let r4: string; let qid = ""; try { qid = q.createQuotation({ customerId: c.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: it.id, quantity: "1", unitPrice: "10", discount: "0" }] }).id; r4 = "returned OK"; } catch (e) { r4 = "threw:" + (e as Error).message; }
  failKeys = new Set();
  out.C2_quotationCreateWriteFails = { result: r4, inMemoryPresent: q.listQuotations().some((x) => x.id === qid), storedPresent: (stored("azzam-marine:quotations:v1").records as Array<{ id: string }>).some((x) => x.id === qid) };

  // D) supplier delete with quota failure (removeSupplier ignores lastPersistError)
  const s0 = sup.listSuppliers().find((s) => !sup.supplierHasHistory(s))!;
  failKeys = new Set(["azzam-marine:suppliers:v1", "azzam-marine:supplier-audit:v1"]);
  let r5: string; try { const res = sup.removeSupplier(s0.id); r5 = JSON.stringify(res.ok ? res.mode : res); } catch (e) { r5 = "threw:" + (e as Error).message; }
  failKeys = new Set();
  out.D_supplierDeleteWriteFails = { result: r5, inMemoryPresent: sup.listSuppliers().some((s) => s.id === s0.id), storedPresent: (stored("azzam-marine:suppliers:v1").records as Array<{ id: string }>).some((s) => s.id === s0.id), lastPersistError: sup.getLastSupplierPersistError() };

  // E) activity log write fails → silently dropped? (audit coverage)
  const actBefore = (stored("azzam-marine:client-activity:v1")?.records ?? []).length;
  failKeys = new Set(["azzam-marine:client-activity:v1"]);
  let r6: string; try { cust.createCustomer({ ...cust.EMPTY_CUSTOMER_FORM, nameEn: "Q cust", nameAr: "ع" } as never); r6 = "customer created"; } catch (e) { r6 = "threw:" + (e as Error).message; }
  failKeys = new Set();
  out.E_activityWriteFails = { result: r6, storedActivityRowsBefore: actBefore, storedActivityRowsAfter: (stored("azzam-marine:client-activity:v1")?.records ?? []).length };
  console.log(JSON.stringify(out, null, 1));
})();
