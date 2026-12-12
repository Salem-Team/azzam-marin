// AM-45: topbar search vs cross-reference codes; alternative links one-way (CD-08)
import "@/lib/test-support/install-local-storage";
import { __resetItemsStoreForTests, getItemById } from "@/lib/items-store";
import { __resetSparePartsStoreForTests, listSpareParts, upsertSpareAlternativeLink } from "@/lib/spare-parts-store";
import { searchGlobalProducts } from "@/lib/global-product-search";
__resetItemsStoreForTests(); __resetSparePartsStoreForTests();
for (const s of listSpareParts() as any[]) {
  const item = getItemById(s.itemId)!;
  const codes: string[] = [...(s.crossReferenceCodes ?? []), ...((s.typedReferences ?? []).map((t: any) => t.value))];
  for (const c of codes) {
    const plain = String(c).replace(/^[A-Z]+:/, "");
    if ([item.partNumber, item.oemNumber, item.itemCode, item.barcode].includes(plain)) continue;
    const hits = searchGlobalProducts(plain, "en").map((h) => h.itemCode);
    console.log(`spare ${s.partNumber} xref '${plain}' (not PN/OEM/code) -> topbar hits:`, hits, "expected", item.itemCode);
  }
}
const [a, b] = listSpareParts();
upsertSpareAlternativeLink(a.id, { partId: b.id, relation: "alternative", note: "" } as any);
const A = listSpareParts().find((s) => s.id === a.id) as any, B = listSpareParts().find((s) => s.id === b.id) as any;
console.log("alt link A->B: on A", JSON.stringify(A.alternatives ?? A.alternativePartIds ?? A.alternativeLinks), "| on B", JSON.stringify(B.alternatives ?? B.alternativePartIds ?? B.alternativeLinks));
