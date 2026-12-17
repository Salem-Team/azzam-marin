// J10 Item creation / CSV import -> supplier linking -> use in purchasing and sales
// UI trace: item form -> createItem (items-store); annex02/catalog-import-dialog.tsx:85/102-103 previewCatalogCsv/commitCatalogCsvPreview
//           (no preview until a duplicate policy is chosen); items/item-suppliers-panel.tsx -> createItemSupplierLink;
//           purchase-invoice-create-dialog / sales-invoice-form-dialog for use. Steps prefixed [A02] are Annex 02 (TA2-XIE, supplier links).
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { fx, supplier, warehouse, customer } from "./common";
import { createItem, getItemByCode, getItemById, listItems, updateItem, itemToFormValues } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { CATALOG_CSV_HEADERS, previewCatalogCsv, commitCatalogCsvPreview } from "@/lib/catalog-excel-import";
import { createItemSupplierLink, listLinksForItem, listLinksForSupplier } from "@/lib/item-suppliers-store";
import { setSupplierStatus } from "@/lib/suppliers-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createGoodsReceipt } from "@/lib/goods-receipts-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { getStockQty } from "@/lib/inventory-stock-store";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { filterItems } from "@/lib/catalog-query";

const csv = (headers: readonly string[], rows: Array<Record<string, string>>) => {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h] ?? "")).join(","))].join("\n");
};
const row = (code: string, extra: Record<string, string> = {}) => ({ itemCode: code, nameEn: `CSV ${code}`, nameAr: `صنف ${code}`, manufacturer: "Volvo", countryCode: "SE", unitOfMeasure: "PCS", minStock: "2", costUsd: "12", costEgp: "", sellUsd: "25", sellEgp: "1250", status: "active", partNumber: `PN-${code}`, oemNumber: `OEM-${code}`, itemType: "operating_supplies", mainCategory: "oils_supplies", ...extra });

setDay("2026-11-01");
fx(50, "2026-11-01");
const S = supplier("SUP-J10"); const S2 = supplier("SUP-J10B");
const W = warehouse("WH-J10"); const C = customer("CUS-J10");

// ---- manual item creation (Annex 01 §3.1) ----
const M = createItem({ ...EMPTY_ITEM_FORM, itemCode: "itm-j10-m", nameEn: "Manual part", nameAr: "قطعة يدوية", status: "active", costUsd: "40", sellUsd: "80", minStock: "1", unitOfMeasure: "PCS", itemType: "spare_part", partNumber: "PN-M-1", oemNumber: "OEM-M-1", manufacturer: "Yanmar", countryCode: "JP", mainCategory: "oils_supplies" } as any);
check("manual item created, code upper-cased", "ITM-J10-M", M.itemCode);
expectThrow("duplicate item code refused", () => createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-J10-M", nameEn: "x", nameAr: "x", status: "active", costUsd: "1", sellUsd: "2" } as any), "duplicate-code");
const fq = (q: string) => filterItems(listItems(), { query: q, type: "", category: "", statuses: "", manufacturer: "", countryCode: "", unitOfMeasure: "", stockLevel: "all", priceMinEgp: "", priceMaxEgp: "", sort: "code_asc" } as any, "en", null).map((i) => i.itemCode);
check("item search by part number / OEM finds the new item", "ITM-J10-M/ITM-J10-M", `${fq("PN-M-1").join(",")}/${fq("OEM-M-1").join(",")}`);

// ---- CSV import (Annex 02 TA2-XIE) ----
const headers = [...CATALOG_CSV_HEADERS].reverse();
const text = csv(headers, [row("ITM-C001"), row("ITM-C002", { status: "bogus" }), row("ITM-C001", { nameEn: "dup" }), row("ITM-J10-M", { sellUsd: "95", nameEn: "", nameAr: "", costUsd: "", manufacturer: "", countryCode: "", partNumber: "", oemNumber: "", itemType: "", mainCategory: "", status: "", unitOfMeasure: "", minStock: "", sellEgp: "" })]);
const pvUpd = previewCatalogCsv(text, "en", "update", listItems);
check("[A02] preview (update policy): 1 create, 1 update, 2 rejects (bad enum, duplicate-in-file)", "1/1/2", `${pvUpd.creates}/${pvUpd.updates}/${pvUpd.rejects}`);
info("[A02] preview row issues", JSON.stringify(pvUpd.rows.map((r) => [r.itemCode, r.action, r.issues.map((i) => i.message)])));
const pvRej = previewCatalogCsv(text, "en", "reject", listItems);
check("[A02] preview (reject policy): existing item row rejected", 3, pvRej.rejects);
const pvSkip = previewCatalogCsv(text, "en", "skip", listItems);
check("[A02] preview (skip policy): existing item row skipped", 1, pvSkip.skips);
const res = commitCatalogCsvPreview(pvUpd);
check("[A02] commit: created 1 / updated 1 / failed 2", "1/1/2", `${res.created}/${res.updated}/${res.failed}`);
const I1 = getItemByCode("ITM-C001")!;
check("[A02] imported item fields by header (reversed columns): cost 12 / sell 25 / PN", "12/25/PN-ITM-C001", `${I1.costUsd}/${I1.sellUsd}/${I1.partNumber}`);
const Mu = getItemById(M.id)!;
check("[A02] partial update: sellUsd 95, other fields kept (cost 40, name, OEM)", "95/40/Manual part/OEM-M-1", `${Mu.sellUsd}/${Mu.costUsd}/${Mu.nameEn}/${Mu.oemNumber}`);
check("[A02] rejected row not created (CSV-2)", undefined, getItemByCode("ITM-C002"));
const pvBadHeader = previewCatalogCsv("itemCode,nameEn\nX,Y", "en", "update", listItems);
check("[A02] missing columns -> invalid-header, nothing previewed", "invalid-header/0", `${pvBadHeader.issues[0]?.code}/${pvBadHeader.rows.length}`);
info("[A02] imported item exchangeRate stamp (no FX column; approved FX is 50)", `${I1.exchangeRate} (${I1.exchangeRateSource})`);
blocked("[A02] import duplicate-handling default", "DEC-TA2-XIE-DUP", "client-chosen default", "explicit user choice required each import (no default)");

// ---- supplier linking ----
const L1 = createItemSupplierLink(I1.id, { supplierId: S.id, supplierItemCode: "S-CSV-1", purchasePrice: "11", currency: "USD", leadTimeDays: "30", minimumOrderQuantity: "10", notes: "", status: "active" } as any);
check("[A02] link created; visible from item and supplier", "1/1", `${listLinksForItem(I1.id).length}/${listLinksForSupplier(S.id).filter((l) => l.itemId === I1.id).length}`);
expectThrow("[A02] duplicate active link refused", () => createItemSupplierLink(I1.id, { supplierId: S.id, supplierItemCode: "", purchasePrice: "11", currency: "USD", leadTimeDays: "", minimumOrderQuantity: "", notes: "", status: "active" } as any), "duplicate");
setSupplierStatus?.(S2.id, "inactive" as any);
expectThrow("[A02] link to inactive supplier refused", () => createItemSupplierLink(I1.id, { supplierId: S2.id, supplierItemCode: "", purchasePrice: "1", currency: "USD", leadTimeDays: "", minimumOrderQuantity: "", notes: "", status: "active" } as any), "inactive-supplier");
info("[A02] link effect on purchasing", "purchase-invoice create does not read item-supplier links (no default price / no supplier filter); links feed profit-report supplier attribution only");

// ---- use in purchasing ----
setDay("2026-11-02");
const pi = postPurchaseInvoice(createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "J10", invoiceDate: "2026-11-02", dueDate: "2026-12-02", currency: "USD", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I1.id, quantity: "20", unitPrice: "11" }, { itemId: M.id, quantity: "5", unitPrice: "40" }] } as any).id);
check("PI with imported + manual items posted: 20x11 + 5x40 = 420", 420, pi.outstandingAmount);
createGoodsReceipt({ purchaseOrderId: pi.purchaseOrderId, warehouseId: W.id, receiptDate: "2026-11-02", notes: "", clientRequestId: "j10-gr", lines: [{ itemId: I1.id, quantity: "20" }, { itemId: M.id, quantity: "5" }] } as any);
check("stock after GR: CSV-1 20 / M 5", "20/5", `${getStockQty(W.id, I1.id)}/${getStockQty(W.id, M.id)}`);

// inactive item cannot enter new documents
updateItem(M.id, { ...itemToFormValues(getItemById(M.id)!), status: "inactive" } as any);
const inactPI = (() => { try { createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "", invoiceDate: "2026-11-02", dueDate: "2026-11-02", currency: "USD", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: M.id, quantity: "1", unitPrice: "40" }] } as any); return "accepted"; } catch (e: any) { return `refused ${e.code ?? e.message}`; } })();
const inactSI = (() => { try { createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: M.id, quantity: "1", unitPrice: "95", discount: "0" }] } as any); return "accepted"; } catch (e: any) { return `refused ${e.code ?? e.message}`; } })();
info("inactive item in new PI / SI (no annex rule; import shipments refuse inactive items)", `PI ${inactPI}; SI ${inactSI}`);
updateItem(M.id, { ...itemToFormValues(getItemById(M.id)!), status: "active" } as any);

// ---- use in sales ----
setDay("2026-11-03");
postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-03", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: I1.id, quantity: "4", unitPrice: "25", discount: "0" }, { itemId: M.id, quantity: "1", unitPrice: "95", discount: "0" }] } as any).id);
check("sale: CSV-1 16 / M 4", "16/4", `${getStockQty(W.id, I1.id)}/${getStockQty(W.id, M.id)}`);
const sr = buildSalesReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id });
check("sales report net 4x25 + 95 = 195; cogs 4x12 + 40 = 88", "195/88", `${sr.totals.netSales}/${sr.totals.cogs}`);
const pr = buildProfitReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id } as any);
check("profit hub gross profit 107", 107, (pr.totals as any).grossProfit);
blocked("[A02] supplier profit attribution for CSV-1 via link", "DEC-TA2-PFI-SUP", "exact supplier profit", "estimate only (primary_link / shipment_link)");
report("J10");
