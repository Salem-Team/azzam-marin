// AM-44: PN uniqueness via Items, clearing PN/OEM propagation, engine->spare conversion
import "@/lib/test-support/install-local-storage";
import { __resetItemsStoreForTests, getItemById, itemToFormValues, updateItem, listItems } from "@/lib/items-store";
import { __resetSparePartsStoreForTests, listSpareParts, isSparePartNumberTaken, createSparePart, spareToFormValues } from "@/lib/spare-parts-store";
__resetItemsStoreForTests(); __resetSparePartsStoreForTests();
const spares = listSpareParts();
console.log("seed spares:", spares.length);
const [a, b] = spares;
if (a && b) {
  const itemB = getItemById(b.itemId)!;
  console.log(`spare A PN=${a.partNumber}, spare B PN=${b.partNumber} (item ${itemB.itemCode} type ${itemB.itemType})`);
  try { updateItem(itemB.id, { ...itemToFormValues(itemB), partNumber: a.partNumber }); } catch (e: any) { console.log("items edit refused", e.message); }
  const pns = listSpareParts().map((s) => s.partNumber.toUpperCase());
  console.log("after Items edit to A's PN: duplicate spare PNs =", pns.filter((p, i) => pns.indexOf(p) !== i));
  const itemA = getItemById(a.itemId)!;
  updateItem(itemA.id, { ...itemToFormValues(itemA), partNumber: "", oemNumber: "" });
  const a2 = listSpareParts().find((s) => s.id === a.id)!;
  console.log("after clearing PN/OEM on Items: item PN", JSON.stringify(getItemById(a.itemId)!.partNumber), "spare PN", JSON.stringify(a2.partNumber), "spare OEM", JSON.stringify(a2.oemNumber));
}
const eng = listItems().find((i) => i.itemType === "marine_engine")!;
try {
  const base = spareToFormValues(spares[0]!) as any;
  const r = createSparePart({ ...base, itemCode: eng.itemCode, partNumber: "PN-NEW-UNIQUE-1" });
  console.log("wizard with engine code", eng.itemCode, "-> item type now", getItemById(eng.id)!.itemType, "(was marine_engine)", "spare", r.part.id);
} catch (e: any) { console.log("engine->spare refused:", e.message); }
