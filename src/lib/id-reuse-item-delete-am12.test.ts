/**
 * REM-B / AM-12 + F7.
 *  AM-12: deleting the newest quotation / item / customer must not free its ID
 *         (or code) for the next record. Was: `generatePrefixedId` = size + 1.
 *  F7:    an item on a quotation, or linked to a spare-part record, cannot be
 *         deleted (was: deleted, leaving the references orphaned).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { createCustomer, deleteCustomer, listCustomers } from "@/lib/customers-store";
import { deleteItemChecked, itemDeleteBlocker } from "@/lib/item-delete";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, getItemById } from "@/lib/items-store";
import { createQuotation, deleteQuotation, getQuotationById } from "@/lib/quotations-store";
import { EMPTY_SPARE_FORM } from "@/lib/spare-parts/spare-part-validation";
import { __resetSparePartsStoreForTests, createSparePart, getSparePartById } from "@/lib/spare-parts-store";
import { setup } from "@/lib/test-support/finance-fixture";

const qt = (itemId: string) =>
  ({ customerId: INITIAL_CUSTOMERS[0]!.id, quoteDate: "2026-12-01", validUntil: "2099-12-31", currency: "USD", notes: "", lines: [{ itemId, quantity: "1", unitPrice: "10", discount: "0" }] }) as never;
const item = (code: string) =>
  createItem({ ...EMPTY_ITEM_FORM, itemCode: code, nameEn: code, nameAr: code, itemType: "spare_part", unitOfMeasure: "pcs", minStock: "1", costUsd: "5", status: "active" } as never);

describe("IDs are never re-issued after delete (AM-12)", () => {
  it("quotation", () => {
    const c = setup();
    createQuotation(qt(c.itemA));
    const second = createQuotation(qt(c.itemA));
    deleteQuotation(second.id);
    const third = createQuotation(qt(c.itemA));
    assert.notEqual(third.id, second.id);
    assert.equal(getQuotationById(second.id), undefined);
  });

  it("item", () => {
    setup();
    const x = item("ITM-X");
    deleteItemChecked(x.id);
    const y = item("ITM-Y");
    assert.notEqual(y.id, x.id);
  });

  it("customer id", () => {
    setup();
    const form = (code: string) =>
      ({ code, nameEn: code, nameAr: code, countryCode: "EG", phone: "", email: "", whatsapp: "", taxId: "", addressEn: "", addressAr: "", notes: "", status: "active" }) as never;
    const a = createCustomer(form("CUS-AM12-A"));
    deleteCustomer(a.id);
    const b = createCustomer(form("CUS-AM12-B"));
    assert.notEqual(b.id, a.id);
    assert.ok(listCustomers().every((cu) => cu.id !== a.id));
  });
});

describe("referenced items cannot be deleted (F7)", () => {
  it("item on a quotation", () => {
    setup();
    const x = item("ITM-Q");
    createQuotation(qt(x.id));
    assert.equal(itemDeleteBlocker(x.id), "on-documents");
    assert.throws(() => deleteItemChecked(x.id), /on-documents/);
    assert.ok(getItemById(x.id));
  });

  it("item linked to a spare-part record", () => {
    setup();
    __resetSparePartsStoreForTests([]);
    const { part, item: linked } = createSparePart({
      ...EMPTY_SPARE_FORM, itemCode: "ITM-SP-1", nameEn: "Hose", nameAr: "خرطوم", partNumber: "PN-F7", oemNumber: "", manufacturerPartNumber: "",
      manufacturer: "Yanmar", countryCode: "JP", countryOfOrigin: "Japan", partCategory: "cooling", unitOfMeasure: "EA", minStock: "1",
      sellEgp: "100", costEgp: "60", status: "active", compatibleEngineIds: [],
    } as never);
    assert.throws(() => deleteItemChecked(linked.id), /linked-spare-part/);
    assert.ok(getItemById(linked.id));
    assert.ok(getSparePartById(part.id));
  });
});
