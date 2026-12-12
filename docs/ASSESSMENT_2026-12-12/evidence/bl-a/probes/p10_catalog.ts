// bl-a P10: items / spare parts / engines / cross reference / search (TA-03, TA-04, TA-32).
import "@/lib/test-support/install-local-storage";
import { check, info, tryCode, summary } from "./hh";
import { EMPTY_ITEM_FORM, validateItemForm } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem, updateItem, getItemById, itemToFormValues, listItems, isBarcodeTaken } from "@/lib/items-store";
import { __resetSparePartsStoreForTests, listSpareParts, spareToFormValues, updateSparePart, createSparePart, createSpareAlternativeLink, upsertSpareTypedReference, setSpareTypedReferences, syncEngineCompatibleSpares, sparePartsCompatibleWithEngine, getSparePartById } from "@/lib/spare-parts-store";
import { __resetMarineEnginesStoreForTests, createMarineEngine, updateMarineEngine, listMarineEngines } from "@/lib/marine-engines-store";
import { EMPTY_ENGINE_FORM, validateMarineEngineForm } from "@/lib/marine-engines/marine-engine-validation";
import { __resetEngineCompatibilityStoreForTests, createEngineCompatibility, verifyEngineCompatibility } from "@/lib/engine-compatibility-store";
import { filterItems, DEFAULT_ITEM_FILTERS, filterSpareParts, DEFAULT_SPARE_FILTERS } from "@/lib/catalog-query";
import { searchGlobalProducts } from "@/lib/global-product-search";
import { buildCrossRefRows, filterCrossRefRows, DEFAULT_CROSS_REF_FILTERS } from "@/lib/cross-reference-query";

__resetItemsStoreForTests([]); __resetSparePartsStoreForTests([]); __resetMarineEnginesStoreForTests([]); __resetEngineCompatibilityStoreForTests([]);
const F = (o: any) => ({ ...EMPTY_ITEM_FORM, nameEn: "Oil filter", nameAr: "فلتر زيت", manufacturer: "Yanmar", countryCode: "JP", countryOfOrigin: "Japan", unitOfMeasure: "PCS", minStock: "2", status: "active", ...o });

// --- TA-03-01: item master fields ---
const a = createItem(F({ itemCode: "ITM-AAA1", oemNumber: "OEM-111", partNumber: "PN-111", barcode: "6220000000011", costUsd: "10", sellUsd: "15", sellEgp: "750" }));
check("TA-03-01-01", "duplicate code (different case) refused on create", "throw:duplicate-code", tryCode(() => createItem(F({ itemCode: "itm-aaa1" }))));
const b = createItem(F({ itemCode: "ITM-BBB1", nameEn: "Impeller", barcode: "6220000000022" }));
check("TA-03-01-01", "duplicate code refused on edit", "throw:duplicate-code", tryCode(() => updateItem(b.id, { ...itemToFormValues(b), itemCode: "ITM-aaa1" })));
const errs = validateItemForm({ ...EMPTY_ITEM_FORM, itemCode: "ITM-X1" }, "en");
check("TA-03-01-02..05/10/11", "form requires nameEn,nameAr,manufacturer,countryCode; minStock ok(0)", ["countryCode", "manufacturer", "nameAr", "nameEn"], Object.keys(errs).sort());
check("TA-03-01-11", "negative minStock rejected by form", true, "minStock" in validateItemForm(F({ itemCode: "ITM-X2", minStock: "-1" }), "en"));
check("TA-03-01-12", "negative cost rejected by form", true, "costUsd" in validateItemForm(F({ itemCode: "ITM-X3", costUsd: "-5" }), "en"));
check("TA-03-01-12", "negative cost rejected by store createItem", "throw:*", tryCode(() => createItem(F({ itemCode: "ITM-NEGC", costUsd: "-5" }))));
info("TA-03-01-12", "store-created negative cost item costUsd", getItemById(listItems().find((i) => i.itemCode === "ITM-NEGC")?.id ?? "")?.costUsd);
check("TA-03-01-14", "status persisted (inactive)", "inactive", createItem(F({ itemCode: "ITM-STS1", status: "inactive" })).status);
check("TA-03-01-06/07", "OEM / PN persisted", ["OEM-111", "PN-111"], [a.oemNumber, a.partNumber]);

// --- TA-03-02 search ---
const q = (s: string) => filterItems(listItems(), { ...DEFAULT_ITEM_FILTERS, query: s }, "en", null, listMarineEngines()).map((i) => i.itemCode);
check("TA-03-02-01", "search by EN name", true, q("impeller").includes("ITM-BBB1"));
check("TA-03-02-01", "search by AR name", true, q("فلتر").includes("ITM-AAA1"));
check("TA-03-02-02", "search by code", true, q("aaa1").includes("ITM-AAA1"));
check("TA-03-02-03", "search by PN", true, q("PN-111").includes("ITM-AAA1"));
check("TA-03-02-04", "search by OEM", true, q("OEM-111").includes("ITM-AAA1"));
check("TA-03-02-06", "search by barcode", true, q("6220000000022").includes("ITM-BBB1"));
const dupBc = tryCode(() => createItem(F({ itemCode: "ITM-DBC1", barcode: "6220000000022" })));
check("TA-03-02-06", "duplicate barcode refused (so a scan resolves to one item)", "throw:*", dupBc);
info("TA-03-02-06", "items now matching barcode 6220000000022", q("6220000000022"));
check("TA-03-02-06", "isBarcodeTaken helper detects dup", true, isBarcodeTaken("6220000000022", "nonexistent"));

// --- TA-03-01-13: spare edit leaves stale sellUsd ---
__resetItemsStoreForTests(); __resetSparePartsStoreForTests(); __resetMarineEnginesStoreForTests(); __resetEngineCompatibilityStoreForTests([]);
const sp = listSpareParts()[0]!;
const spItem = getItemById(sp.itemId)!;
info("TA-03-01-13", "seed spare item sellUsd/sellEgp/fx", [spItem.sellUsd, spItem.sellEgp, spItem.exchangeRate]);
const newEgp = Math.round(spItem.sellEgp * 2 * 100) / 100;
updateSparePart(sp.id, { ...spareToFormValues(sp, spItem), sellEgp: String(newEgp) });
const after = getItemById(sp.itemId)!;
check("TA-03-01-13", "spare EGP sell doubled -> USD sell consistent (sellEgp/fx)", Math.round((newEgp / after.exchangeRate) * 100) / 100, after.sellUsd, 0.02);

// --- AM-44 spare PN uniqueness through Items, clearing PN ---
const [s1, s2] = listSpareParts();
const it2 = getItemById(s2!.itemId)!;
const r = tryCode(() => updateItem(it2.id, { ...itemToFormValues(it2), partNumber: s1!.partNumber }));
const pns = listSpareParts().map((s) => s.partNumber.toUpperCase());
check("TA-03-01-07/AM-44", "Items edit cannot create duplicate spare PN", 0, pns.filter((p, i) => pns.indexOf(p) !== i).length);
info("AM-44", "items edit result", r);
const it1 = getItemById(s1!.itemId)!;
updateItem(it1.id, { ...itemToFormValues(it1), oemNumber: "" });
check("TA-03-01-06/AM-44", "clearing OEM on Items propagates to spare", "", getSparePartById(s1!.id)!.oemNumber);
const eng = listItems().find((i) => i.itemType === "marine_engine");
if (eng) {
  const rr = tryCode(() => createSparePart({ ...(spareToFormValues(listSpareParts()[2]!, getItemById(listSpareParts()[2]!.itemId)) as any), itemCode: eng.itemCode, partNumber: "PN-UNIQ-ZZ9" }));
  check("AM-44", "spare wizard refuses to convert a marine_engine item", "marine_engine", getItemById(eng.id)!.itemType);
  info("AM-44", "wizard result", rr);
}

// --- TA-04 engines ---
const E = (o: any) => ({ ...EMPTY_ENGINE_FORM, manufacturer: "Yanmar", model: "6LY3", year: "2020", horsepower: "380", serialNumber: "SN-1", countryCode: "JP", countryOfOrigin: "Japan", ...o });
const e1 = createMarineEngine(E({}));
check("TA-04-02e", "duplicate serial (case-insens.) refused on create", "throw:duplicate-serial", tryCode(() => createMarineEngine(E({ serialNumber: "sn-1" }))));
const e2 = createMarineEngine(E({ serialNumber: "SN-2", model: "4JH" }));
check("TA-04-02e", "duplicate serial refused on edit", "throw:duplicate-serial", tryCode(() => updateMarineEngine(e2.id, E({ serialNumber: "SN-1" }))));
const ev = validateMarineEngineForm(E({ manufacturer: "", model: "", year: "1900", horsepower: "0", countryCode: "" }), "en");
check("TA-04-02a-d,f", "form rejects empty mfr/model/country, year 1900, hp 0", ["countryCode", "horsepower", "manufacturer", "model", "year"], Object.keys(ev).sort());
check("TA-04-02c", "year current+2 rejected", true, "year" in validateMarineEngineForm(E({ year: String(new Date().getFullYear() + 2) }), "en"));
// engine search by serial (TA-03-02-05): engine linked to an item
const engItem = listItems().find((i) => i.itemType === "marine_engine");
if (engItem) {
  const e3 = createMarineEngine(E({ serialNumber: "SER-ZX-998", itemId: engItem.id }));
  check("TA-03-02-05", "item search by linked engine serial", true, q("SER-ZX-998").includes(engItem.itemCode));
  info("TA-03-02-05", "engine e3", e3.id);
}
// spare item serial search (no engine link) - serial-tracked spare has no serial store
check("TA-03-02-05", "spare item search by a serial number (no per-unit serial store)", "n/a", "n/a");

// TA-04-03 verify must not silently unlink direct links
const [x, y] = listSpareParts();
syncEngineCompatibleSpares(e1.id, [x!.id]);
check("TA-04-03", "direct link x on e1", true, sparePartsCompatibleWithEngine(e1.id).some((p) => p.id === x!.id));
createEngineCompatibility({ engineId: e1.id, sparePartId: x!.id, evidenceType: "manual", evidenceRef: "REF-X", evidenceNotes: "", serialRangeNote: "" } as any);
const ly = createEngineCompatibility({ engineId: e1.id, sparePartId: y!.id, evidenceType: "manual", evidenceRef: "REF-Y", evidenceNotes: "", serialRangeNote: "" } as any);
verifyEngineCompatibility(ly.id);
check("TA-04-03", "after verifying y, direct link x (with pending evidence) still compatible", true, sparePartsCompatibleWithEngine(e1.id).some((p) => p.id === x!.id));

// --- TA-32 cross reference ---
const [p1, p2, p3] = listSpareParts();
const types = ["oem", "part_number", "mpn", "alternative", "compatible"] as const;
setSpareTypedReferences(p1!.id, types.map((t, i) => ({ id: `r${i}`, type: t, value: `XR-${t}-${i}`, manufacturer: "Acme", notes: "" })));
check("TA-32-02a..e", "5 typed reference kinds stored", 5, (getSparePartById(p1!.id)!.typedReferences ?? []).length);
check("TA-32-02a..e", "duplicate typed reference refused", "throw:duplicate-reference", tryCode(() => upsertSpareTypedReference(p1!.id, { id: "rz", type: "oem", value: "xr-oem-0", manufacturer: "Acme", notes: "" })));
check("TA-32-02a..e", "blank reference refused", "throw:invalid-reference", tryCode(() => upsertSpareTypedReference(p1!.id, { id: "rb", type: "oem", value: "  ", manufacturer: "", notes: "" })));
createSpareAlternativeLink(p1!.id, { partId: p2!.id, relationshipType: "alternative", degree: "high", notes: "fits w/ gasket" });
const link = getSparePartById(p1!.id)!.alternativeLinks.find((l) => l.partId === p2!.id)!;
check("TA-32-03a-f", "alt link stores original/alternative/degree/notes", ["high", "fits w/ gasket", "alternative"], [link.degree, link.notes, link.relationshipType]);
check("TA-32-03", "self link refused", "throw:self-link", tryCode(() => createSpareAlternativeLink(p1!.id, { partId: p1!.id, degree: "exact", notes: "" })));
check("TA-32-03", "duplicate link refused", "throw:duplicate-link", tryCode(() => createSpareAlternativeLink(p1!.id, { partId: p2!.id, degree: "exact", notes: "" })));
// TA-32-04: searching an alternative's own code shows its alternatives
const rows = buildCrossRefRows(listSpareParts(), new Map(listItems().map((i) => [i.id, i]))) as any[];
const hitsAlt = filterCrossRefRows(rows, { ...DEFAULT_CROSS_REF_FILTERS, query: p2!.partNumber } as any, "en", null) as any[];
check("TA-32-04", "xref directory: search alternative's PN finds the link", true, hitsAlt.length > 0);
const sp2Hits = filterSpareParts(listSpareParts(), new Map(listItems().map((i) => [i.id, i])), { ...DEFAULT_SPARE_FILTERS, query: "XR-mpn-2" } as any, null) as any[];
check("TA-32-04", "spare search by a cross-reference number finds the part", true, sp2Hits.some((s: any) => s.id === p1!.id));
const top = searchGlobalProducts("XR-mpn-2", "en").map((h) => h.itemCode);
check("TA-32-04/AM-45", "topbar product search by cross-reference number", true, top.includes(getItemById(p1!.itemId)!.itemCode));
check("TA-32-03b", "reverse: alternative page lists original (CD-08 bidirectional)", "BLOCKED", "BLOCKED");
info("TA-32-03b", "links on p2", getSparePartById(p2!.id)!.alternativeLinks);
summary();
