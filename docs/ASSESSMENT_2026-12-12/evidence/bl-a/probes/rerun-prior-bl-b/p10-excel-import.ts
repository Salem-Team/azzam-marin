// AM-25: positional mapping, update blanks fields, enum coercion
import "@/lib/test-support/install-local-storage";
import { previewCatalogCsv, commitCatalogCsvPreview } from "@/lib/catalog-excel-import";
import { exportItemsCsv } from "@/lib/catalog-query";
import { __resetItemsStoreForTests, listItems, getItemById, updateItem, itemToFormValues } from "@/lib/items-store";
__resetItemsStoreForTests();
const it = getItemById("item-001")!;
updateItem(it.id, { ...itemToFormValues(it), descriptionEn: "Keep me", barcode: "6221001000001", targetMarginPct: "45" } as any);
const before = getItemById("item-001")!;
// 1) re-import the app's own export (column order differs from template)
const csv = exportItemsCsv([before], "en");
const p = previewCatalogCsv(csv, "en", "update", () => listItems());
console.log("re-import own export: header issues", p.issues.filter((i) => i.code === "invalid-header").length, "| row action", p.rows[0]?.action, "| parsed itemCode", JSON.stringify(p.rows[0]?.itemCode), "nameEn", JSON.stringify(p.rows[0]?.values.nameEn), "costUsd", JSON.stringify(p.rows[0]?.values.costUsd), "issues", p.rows[0]?.issues.map((i) => i.message).join("; "));
// 2) reordered template columns: costUsd and sellUsd swapped in the header
const hdr = "itemCode,nameEn,nameAr,manufacturer,countryCode,unitOfMeasure,minStock,sellUsd,costEgp,costUsd,sellEgp,status,partNumber,oemNumber,itemType,mainCategory";
const row = `ITM-0001,Marine Engine Oil 15W-40,زيت,Mobil,US,L,20,99,582,12,850,active,,,operating_supplies,oils_supplies`;
const p2 = previewCatalogCsv(`${hdr}\n${row}\n`, "en", "update", () => listItems());
console.log("reordered header (sellUsd=99 costUsd=12): parsed costUsd", p2.rows[0]?.values.costUsd, "sellUsd", p2.rows[0]?.values.sellUsd, "(expected cost 12 sell 99)");
// 3) update blanks fields not in file
const okHdr = "itemCode,nameEn,nameAr,manufacturer,countryCode,unitOfMeasure,minStock,costUsd,costEgp,sellUsd,sellEgp,status,partNumber,oemNumber,itemType,mainCategory";
const okRow = `ITM-0001,Marine Engine Oil 15W-40,زيت محرك,Mobil,US,L,20,12,582,17.5,850,ACTIVEX,,,bogus_type,oils_supplies`;
const p3 = previewCatalogCsv(`${okHdr}\n${okRow}\n`, "en", "update", () => listItems());
console.log("invalid enums status=ACTIVEX itemType=bogus_type -> action", p3.rows[0]?.action, "status", p3.rows[0]?.values.status, "itemType", p3.rows[0]?.values.itemType, "issues", p3.rows[0]?.issues.length);
commitCatalogCsvPreview(p3);
const after = getItemById("item-001")!;
console.log("after update: descriptionEn", JSON.stringify(before.descriptionEn), "->", JSON.stringify(after.descriptionEn), "| barcode", before.barcode, "->", JSON.stringify(after.barcode), "| targetMargin", before.targetMarginPct, "->", after.targetMarginPct, "| itemType", before.itemType, "->", after.itemType);
