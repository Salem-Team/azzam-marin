// Dynamic audit-coverage check (AGENTS.md 17a): does each mutation add an activity row with actor + ISO datetime?
import "@/lib/test-support/install-local-storage";
(async () => {
  const act = await import("@/lib/client-activity-store");
  const sp = await import("@/lib/spare-parts-store");
  const { EMPTY_SPARE_FORM } = await import("@/lib/spare-parts/spare-part-validation");
  const isl = await import("@/lib/item-suppliers-store");
  const { listSuppliers } = await import("@/lib/suppliers-store");
  const cu = await import("@/lib/customers-store");
  const it = await import("@/lib/items-store");
  const { EMPTY_ITEM_FORM } = await import("@/lib/items/item-validation");
  const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
  const out: Record<string, unknown> = {};
  const probe = (name: string, fn: () => void) => {
    const before = act.listClientActivity().length;
    let err: string | null = null; try { fn(); } catch (e) { err = (e as Error).message; }
    const rows = act.listClientActivity().slice(0, act.listClientActivity().length - before);
    out[name] = { error: err, newRows: rows.length, allHaveActorAndIso: rows.length > 0 && rows.every((r) => !!r.actorUserId && !!r.actorNameEn && !!r.actorNameAr && ISO.test(r.createdAt)), sample: rows[0] ? { createdAt: rows[0].createdAt, actorUserId: rows[0].actorUserId, summaryEn: rows[0].summaryEn } : null };
  };
  let partId = ""; let itemId = "";
  probe("createSparePart", () => { const r = sp.createSparePart({ ...EMPTY_SPARE_FORM, nameEn: "AUD spare", nameAr: "ق", partNumber: "AUD-1", manufacturer: "Yanmar", unitOfMeasure: "PCS" } as never) as { part: { id: string }; item: { id: string } }; partId = r.part.id; itemId = r.item.id; });
  probe("updateSparePart", () => { sp.updateSparePart(partId, { ...EMPTY_SPARE_FORM, nameEn: "AUD spare v2", nameAr: "ق", partNumber: "AUD-1", manufacturer: "Yanmar", unitOfMeasure: "PCS" } as never); });
  let linkId = "";
  probe("createItemSupplierLink", () => { linkId = isl.createItemSupplierLink(itemId, { supplierId: listSuppliers()[0]!.id, supplierItemCode: "A1", purchasePrice: "3", currency: "USD", leadTimeDays: "1", minimumOrderQuantity: "1", notes: "", status: "active" } as never).id; });
  probe("updateItemSupplierLink", () => { isl.updateItemSupplierLink(linkId, { supplierId: listSuppliers()[0]!.id, supplierItemCode: "A1", purchasePrice: "4", currency: "USD", leadTimeDays: "1", minimumOrderQuantity: "1", notes: "", status: "active" } as never); });
  probe("removeItemSupplierLink", () => { isl.removeItemSupplierLink(linkId); });
  probe("deleteSparePart", () => { sp.deleteSparePart(partId); });
  probe("createCustomer", () => { cu.createCustomer({ ...cu.EMPTY_CUSTOMER_FORM, nameEn: "AUD c", nameAr: "ع" } as never); });
  let iid = "";
  probe("createItem", () => { iid = it.createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-AUD", nameEn: "a", nameAr: "ا", unitOfMeasure: "PCS" }).id; });
  probe("updateItem", () => { it.updateItem(iid, { ...EMPTY_ITEM_FORM, itemCode: "ITM-AUD", nameEn: "a2", nameAr: "ا", unitOfMeasure: "PCS" }); });
  probe("deleteItem", () => { it.deleteItem(iid); });
  console.log(JSON.stringify(out, null, 1));
  setTimeout(() => process.exit(0), 50);
})();
