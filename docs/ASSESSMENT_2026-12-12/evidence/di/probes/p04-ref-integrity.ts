// AM-12 / AM-13 / AM-38 + referential-integrity probe (real workspace, fresh browser)
import "@/lib/test-support/install-local-storage";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, deleteItem, listItems, getItemById } from "@/lib/items-store";
import { listMarineEngines } from "@/lib/marine-engines-store";
import { listSpareParts } from "@/lib/spare-parts-store";
import { createQuotation, deleteQuotation, listQuotations } from "@/lib/quotations-store";
import { createCustomer, EMPTY_CUSTOMER_FORM, listCustomers } from "@/lib/customers-store";
import { deleteCustomerIfUnused } from "@/lib/customers-hub";
import { createWarehouse, deleteWarehouse, EMPTY_WAREHOUSE_FORM, listWarehouses } from "@/lib/warehouses-store";
import { EMPTY_SUPPLIER_FORM } from "@/lib/suppliers/supplier-validation";
import { createSupplier, removeSupplier } from "@/lib/suppliers-store";
import { createItemSupplierLink, listItemSupplierLinks } from "@/lib/item-suppliers-store";
import { listClientActivity } from "@/lib/client-activity-store";

const out: Record<string, unknown> = {};
const f = (o: Partial<typeof EMPTY_ITEM_FORM>) => ({ ...EMPTY_ITEM_FORM, nameEn: "Probe", nameAr: "اختبار", unitOfMeasure: "PCS", sellUsd: "10", costUsd: "5", ...o });

// AM-13 barcode uniqueness
const a = createItem(f({ itemCode: "ITM-PRB1", barcode: "6299999000011" }));
let dupBarcode: string;
try { const b = createItem(f({ itemCode: "ITM-PRB2", barcode: "6299999000011" })); dupBarcode = `ACCEPTED (${a.id} and ${b.id} share barcode)`; } catch (e) { dupBarcode = "rejected:" + (e as Error).message; }
out.AM13_duplicateBarcodeOnCreate = dupBarcode;
out.AM13_itemsWithBarcode = listItems().filter((i) => i.barcode === "6299999000011").map((i) => i.id);

// AM-12: delete an item that a draft quotation references, then ID reuse
const cust = listCustomers()[0]!;
const victim = createItem(f({ itemCode: "ITM-VICTIM", nameEn: "Victim item" }));
const q1 = createQuotation({ customerId: cust.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: victim.id, quantity: "2", unitPrice: "10", discount: "0" }] });
let delRes: string; try { delRes = String(deleteItem(victim.id)); } catch (e) { delRes = "blocked:" + (e as Error).message; }
out.AM12_deleteItemReferencedByQuotation = { item: victim.id, quotation: q1.number, deleteResult: delRes };
const newcomer = createItem(f({ itemCode: "ITM-NEWCOMER", nameEn: "Unrelated new item" }));
out.AM12_idReuse = { deletedId: victim.id, newItemId: newcomer.id, reused: newcomer.id === victim.id, quotationLineNowResolvesTo: getItemById(listQuotations().find((q) => q.id === q1.id)!.lines[0]!.itemId)?.nameEn ?? null };

// AM-12: delete an engine's item spine (no stock) → orphan engine
const eng = listMarineEngines()[0]!;
let engDel: string; try { engDel = String(deleteItem(eng.itemId)); } catch (e) { engDel = "blocked:" + (e as Error).message; }
out.AM12_deleteEngineSpineItem = { engine: eng.id, itemId: eng.itemId, deleteResult: engDel, engineStillListed: listMarineEngines().some((e) => e.id === eng.id), itemExists: !!getItemById(eng.itemId) };
const sp = listSpareParts()[0]!;
let spDel: string; try { spDel = String(deleteItem(sp.itemId)); } catch (e) { spDel = "blocked:" + (e as Error).message; }
out.AM12_deleteSpareSpineItemViaItems = { spare: sp.id, itemId: sp.itemId, deleteResult: spDel, spareStillListed: listSpareParts().some((p) => p.id === sp.id), itemExists: !!getItemById(sp.itemId) };

// AM-38 quotation numbering after delete
const q2 = createQuotation({ customerId: cust.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: newcomer.id, quantity: "1", unitPrice: "10", discount: "0" }] });
const q3 = createQuotation({ customerId: cust.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: newcomer.id, quantity: "1", unitPrice: "10", discount: "0" }] });
deleteQuotation(q1.id);
const q4 = createQuotation({ customerId: cust.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: newcomer.id, quantity: "1", unitPrice: "10", discount: "0" }] });
const nums = listQuotations().map((q) => `${q.id}:${q.number}`);
const numberCounts = new Map<string, number>(); for (const q of listQuotations()) numberCounts.set(q.number, (numberCounts.get(q.number) ?? 0) + 1);
out.AM38_quotations = { all: nums, duplicateNumbers: [...numberCounts].filter(([, n]) => n > 1).map(([k]) => k) };
deleteQuotation(q4.id);
const q5 = createQuotation({ customerId: cust.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: newcomer.id, quantity: "1", unitPrice: "10", discount: "0" }] });
out.AM12_quotationIdReuse = { deletedId: q4.id, newId: q5.id, reused: q4.id === q5.id, q2: q2.id, q3: q3.id };

// Customer ID reuse + audit trail misattribution
const c1 = createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "Old Customer", nameAr: "قديم" } as never);
const del = deleteCustomerIfUnused(c1.id);
const c2 = createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "Brand-new Customer", nameAr: "جديد" } as never);
const actForId = listClientActivity().filter((e) => e.entityType === "customer" && e.entityId === c2.id).map((e) => e.summaryEn);
out.AM12_customerIdReuse = { deleted: `${c1.id}/${c1.code} (${del})`, created: `${c2.id}/${c2.code}`, idReused: c1.id === c2.id, codeReused: c1.code === c2.code, activityRowsNowAttributedToNewCustomer: actForId, deleteLoggedToActivity: listClientActivity().some((e) => e.entityType === "customer" && e.action === "delete") };

// Warehouse delete with a draft quotation->? (warehouse refs live on invoices/POs/stocktakes) — use a draft stocktake if API allows
const wh = createWarehouse({ ...EMPTY_WAREHOUSE_FORM, nameEn: "Probe WH", nameAr: "مخزن" });
let whDel: string; try { deleteWarehouse(wh.id); whDel = "deleted"; } catch (e) { whDel = "blocked:" + (e as Error).message; }
const wh2 = createWarehouse({ ...EMPTY_WAREHOUSE_FORM, nameEn: "Probe WH 2", nameAr: "مخزن ٢" });
out.warehouseIdReuse = { deleted: `${wh.id}/${wh.code} ${whDel}`, created: `${wh2.id}/${wh2.code}`, reused: wh.id === wh2.id };
out.warehouseDeleteLoggedToActivity = listClientActivity().some((e) => e.entityType === "warehouse" && e.action === "delete");

// Supplier with an item-supplier price link deleted → orphan link?
const sup = createSupplier({ ...EMPTY_SUPPLIER_FORM, code: "SUP-PRB", nameEn: "Probe Supplier", nameAr: "مورد", countryCode: "EG", category: "engines" } as never);
const link = createItemSupplierLink(newcomer.id, { supplierId: sup.id, supplierItemCode: "X1", purchasePrice: "4", currency: "USD", leadTimeDays: "5", minimumOrderQuantity: "1", notes: "", status: "active" });
const rs = removeSupplier(sup.id);
out.supplierDeleteWithPriceLink = { removeResult: rs.ok ? rs.mode : rs.reason, linkStillPresent: listItemSupplierLinks().some((l) => l.id === link.id && l.supplierId === sup.id) };

console.log(JSON.stringify(out, null, 1));
