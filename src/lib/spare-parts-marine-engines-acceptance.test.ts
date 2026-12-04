/**
 * Spare parts + marine engines acceptance scenarios (frontend-local).
 * One shared CatalogItem identity; inventory ledger is the stock SoT.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import {
  DEFAULT_ENGINE_FILTERS,
  DEFAULT_SPARE_FILTERS,
  explainSpareQueryMatch,
  exportEngineCompatibilityCsv,
  filterEngines,
  filterSpareParts,
} from "@/lib/catalog-query";
import {
  buildCrossRefRows,
  explainCrossRefQueryMatch,
  filterCrossRefRows,
  DEFAULT_CROSS_REF_FILTERS,
} from "@/lib/cross-reference-query";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import {
  createGoodsReceipt,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  issueStock,
  listStockMovements,
  receiveStock,
  sumStockQtyForItem,
  transferStock,
} from "@/lib/inventory-stock-store";
import {
  __resetItemsStoreForTests,
  getItemById,
  listItems,
} from "@/lib/items-store";
import { relatedSalesForEngine } from "@/lib/marine-engines/engine-related-sales";
import { EMPTY_ENGINE_FORM } from "@/lib/marine-engines/marine-engine-validation";
import {
  __resetMarineEnginesStoreForTests,
  createMarineEngine,
  getMarineEngineById,
  listMarineEngines,
} from "@/lib/marine-engines-store";
import {
  createPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import {
  createSalesInvoice,
  listSalesInvoices,
  postSalesInvoice,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import { EMPTY_SPARE_FORM } from "@/lib/spare-parts/spare-part-validation";
import {
  __rehydrateSparePartsStoreForTests,
  __resetSparePartsStoreForTests,
  createSparePart,
  deleteSparePart,
  listSpareParts,
  sparePartsCompatibleWithEngine,
  syncEngineCompatibleSpares,
  updateSparePart,
} from "@/lib/spare-parts-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
  EMPTY_WAREHOUSE_FORM,
} from "@/lib/warehouses-store";
import type {
  MarineEngineFormValues,
  SparePartFormValues,
} from "@/types/catalog";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseFormValues } from "@/types/warehouse";

const testSupplier: SupplierRecord = {
  id: "sup-acc-sp",
  code: "SUP-ACC-SP",
  origin: "seed",
  nameEn: "Acc Supplier",
  nameAr: "مورد اختبار",
  countryCode: "EG",
  category: "spareParts",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  bank: {
    bankName: "",
    accountName: "",
    iban: "",
    swift: "",
    currency: "USD",
  },
  status: "active",
  totalPurchases: 0,
  totalPayments: 0,
  balance: 0,
  lastTransactionDate: "2026-01-01",
  purchaseOrderIds: [],
  purchaseIds: [],
  paymentIds: [],
};

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function spareForm(
  overrides: Partial<SparePartFormValues> = {},
): SparePartFormValues {
  return {
    ...EMPTY_SPARE_FORM,
    itemCode: "ITM-ACC-SP-1",
    nameEn: "Oil Filter Element",
    nameAr: "عنصر فلتر زيت",
    partNumber: "PN-ACC-100",
    oemNumber: "OEM-ACC-100",
    manufacturerPartNumber: "MPN-ACC-100",
    manufacturer: "Yanmar",
    countryCode: "JP",
    countryOfOrigin: "Japan",
    partCategory: "filters",
    unitOfMeasure: "EA",
    minStock: "5",
    sellEgp: "450",
    costEgp: "280",
    status: "active",
    ...overrides,
  };
}

function engineForm(
  overrides: Partial<MarineEngineFormValues> = {},
): MarineEngineFormValues {
  return {
    ...EMPTY_ENGINE_FORM,
    manufacturer: "Yanmar",
    model: "4JH45",
    year: "2020",
    horsepower: "45",
    serialNumber: "SN-ACC-ENG-1",
    countryCode: "JP",
    countryOfOrigin: "Japan",
    status: "active",
    notes: "",
    ...overrides,
  };
}

function whForm(
  overrides: Partial<WarehouseFormValues> = {},
): WarehouseFormValues {
  return {
    ...EMPTY_WAREHOUSE_FORM,
    code: "WH-ACC-A",
    nameEn: "Warehouse A",
    nameAr: "مخزن أ",
    kind: "other",
    status: "active",
    ...overrides,
  };
}

describe("spare-parts + marine-engines acceptance", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetSparePartsStoreForTests([]);
    __resetMarineEnginesStoreForTests([]);
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetSuppliersStoreForTests([testSupplier]);
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetCustomersStoreForTests(INITIAL_CUSTOMERS);
  });

  it("scenario A: create spare on catalog spine, receive stock, balances + movements", () => {
    const { part, item } = createSparePart(spareForm());
    assert.equal(item.itemType, "spare_part");
    assert.equal(getItemById(item.id)?.itemCode, "ITM-ACC-SP-1");
    assert.ok(listItems().some((i) => i.id === item.id));
    assert.ok(listSpareParts().some((p) => p.id === part.id));

    const wh = createWarehouse(whForm());
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 20,
      operationId: "acc-recv-20",
    });
    assert.equal(getStockQty(wh.id, item.id), 20);
    assert.equal(sumStockQtyForItem(item.id), 20);
    assert.ok(
      listStockMovements().some(
        (m) => m.itemId === item.id && m.type === "receipt" && m.qty === 20,
      ),
    );

    // Edit technical fields must not rewrite stock.
    updateSparePart(part.id, spareForm({ oemNumber: "OEM-ACC-100B", nameEn: "Oil Filter Element v2" }));
    assert.equal(getStockQty(wh.id, item.id), 20);
    assert.equal(sumStockQtyForItem(item.id), 20);

    assert.throws(
      () => deleteSparePart(part.id),
      (err: unknown) => err instanceof Error && err.message === "has-stock",
    );
    assert.ok(getSpareAlive(part.id));
  });

  it("scenario B: engine compatibility bidirectional + persist", () => {
    const a = createSparePart(spareForm({ itemCode: "ITM-A", partNumber: "PN-A", oemNumber: "OEM-A" }));
    const b = createSparePart(
      spareForm({
        itemCode: "ITM-B",
        partNumber: "PN-B",
        oemNumber: "OEM-B",
        nameEn: "B",
      }),
    );
    const c = createSparePart(
      spareForm({
        itemCode: "ITM-C",
        partNumber: "PN-C",
        oemNumber: "OEM-C",
        nameEn: "C",
      }),
    );
    const engine = createMarineEngine(engineForm());

    syncEngineCompatibleSpares(engine.id, [a.part.id, b.part.id, c.part.id]);
    const linked = sparePartsCompatibleWithEngine(engine.id);
    assert.equal(linked.length, 3);

    for (const part of [a.part, b.part, c.part]) {
      const refreshed = listSpareParts().find((p) => p.id === part.id)!;
      assert.ok(refreshed.compatibleEngineIds.includes(engine.id));
    }

    // Duplicate sync is idempotent.
    syncEngineCompatibleSpares(engine.id, [a.part.id, b.part.id, c.part.id]);
    assert.equal(sparePartsCompatibleWithEngine(engine.id).length, 3);

    __rehydrateSparePartsStoreForTests();
    assert.equal(sparePartsCompatibleWithEngine(engine.id).length, 3);
    assert.ok(getMarineEngineById(engine.id));
  });

  it("scenario C: alternative parts + cross-ref search matched field", () => {
    const original = createSparePart(
      spareForm({
        itemCode: "ITM-ORIG",
        partNumber: "PN-ORIG",
        oemNumber: "OEM-ORIG",
      }),
    );
    const alt1 = createSparePart(
      spareForm({
        itemCode: "ITM-ALT1",
        partNumber: "PN-ALT1",
        oemNumber: "OEM-ALT1",
        nameEn: "Alt 1",
      }),
    );
    const alt2 = createSparePart(
      spareForm({
        itemCode: "ITM-ALT2",
        partNumber: "PN-ALT2",
        oemNumber: "OEM-ALT2",
        nameEn: "Alt 2",
      }),
    );

    updateSparePart(original.part.id, {
      ...spareForm({
        itemCode: "ITM-ORIG",
        partNumber: "PN-ORIG",
        oemNumber: "OEM-ORIG",
      }),
      alternativeLinks: [
        {
          partId: alt1.part.id,
          degree: "exact",
          relationshipType: "alternative",
          notes: "exact alt",
        },
        {
          partId: alt2.part.id,
          degree: "functional",
          relationshipType: "compatible",
          notes: "compatible alt",
        },
      ],
    });

    const itemsById = new Map(listItems().map((i) => [i.id, i]));
    const rows = buildCrossRefRows(listSpareParts(), itemsById);
    assert.equal(rows.length, 2);

    const filtered = filterCrossRefRows(
      rows,
      { ...DEFAULT_CROSS_REF_FILTERS, query: "OEM-ALT1" },
      "en",
      null,
    );
    assert.equal(filtered.length, 1);
    assert.equal(
      explainCrossRefQueryMatch(filtered[0]!, "OEM-ALT1"),
      "alternativeOem",
    );

    const spareHits = filterSpareParts(
      listSpareParts(),
      itemsById,
      { ...DEFAULT_SPARE_FILTERS, query: "OEM-ORIG" },
      null,
    );
    assert.equal(spareHits.length, 1);
    assert.equal(
      explainSpareQueryMatch(spareHits[0]!, itemsById.get(spareHits[0]!.itemId), "OEM-ORIG"),
      "oemNumber",
    );
  });

  it("scenario D: operational chain receive → transfer → issue on spare item", () => {
    const { item } = createSparePart(spareForm({ itemCode: "ITM-OPS", partNumber: "PN-OPS", oemNumber: "OEM-OPS" }));
    const a = createWarehouse(whForm({ code: "WH-OPS-A" }));
    const b = createWarehouse({
      ...whForm({ code: "WH-OPS-B", nameEn: "B", nameAr: "ب" }),
    });

    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 15, operationId: "ops-recv" });
    transferStock({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      itemId: item.id,
      qty: 6,
      operationId: "ops-xfer",
    });
    issueStock({
      warehouseId: a.id,
      itemId: item.id,
      qty: 2,
      operationId: "ops-issue",
    });

    assert.equal(getStockQty(a.id, item.id), 7);
    assert.equal(getStockQty(b.id, item.id), 6);
    assert.equal(sumStockQtyForItem(item.id), 13);
    assert.ok(listStockMovements().filter((m) => m.itemId === item.id).length >= 4);
  });

  it("scenario D2: spare on PO → GR → sales issue + engine-related sales", () => {
    const { part, item } = createSparePart(
      spareForm({
        itemCode: "ITM-FLOW",
        partNumber: "PN-FLOW",
        oemNumber: "OEM-FLOW",
      }),
    );
    const engine = createMarineEngine(engineForm({ serialNumber: "SN-FLOW-1" }));
    syncEngineCompatibleSpares(engine.id, [part.id]);

    const wh = createWarehouse(whForm({ code: "WH-FLOW" }));
    const draft = createPurchaseOrder({
      supplierId: testSupplier.id,
      orderDate: "2026-03-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "12", unitPrice: "18" }],
    });
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: wh.id,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "12" }],
    });
    assert.equal(getStockQty(wh.id, item.id), 12);

    const inv = createSalesInvoice({
      customerId: INITIAL_CUSTOMERS[0]!.id,
      warehouseId: wh.id,
      invoiceDate: "2026-03-03",
      paymentMethod: "cash",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: item.id, quantity: "3", unitPrice: "40", discount: "0" },
      ],
    });
    assert.equal(getStockQty(wh.id, item.id), 12);
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(wh.id, item.id), 9);

    const sales = relatedSalesForEngine(
      engine.id,
      listSalesInvoices(),
      listSpareParts(),
    );
    assert.equal(sales.length, 1);
    assert.equal(sales[0]!.itemId, item.id);
    assert.equal(sales[0]!.quantity, 3);

    const linkedPart = listSpareParts().find((p) => p.id === part.id)!;
    const byModel = filterSpareParts(
      listSpareParts(),
      new Map(listItems().map((i) => [i.id, i])),
      { ...DEFAULT_SPARE_FILTERS, query: "4JH45" },
      null,
      listMarineEngines(),
    );
    assert.ok(byModel.some((p) => p.id === part.id));
    assert.equal(
      explainSpareQueryMatch(
        linkedPart,
        getItemById(item.id),
        "4JH45",
        listMarineEngines(),
      ),
      "engineModel",
    );

    const csv = exportEngineCompatibilityCsv(
      listMarineEngines(),
      listSpareParts(),
      new Map(listItems().map((i) => [i.id, i])),
    );
    assert.ok(csv.includes(engine.id));
    assert.ok(csv.includes(part.partNumber));
  });

  it("scenario E: invalid ops — duplicate part, duplicate engine serial, delete with history", () => {
    createSparePart(spareForm());
    assert.throws(() => createSparePart(spareForm()), (err: unknown) => {
      const msg = err instanceof Error ? err.message : "";
      return msg === "duplicate-part" || msg === "duplicate-code";
    });

    createMarineEngine(engineForm());
    assert.throws(
      () => createMarineEngine(engineForm({ model: "Other" })),
      (err: unknown) =>
        err instanceof Error && err.message === "duplicate-serial",
    );

    const engines = filterEngines(
      listMarineEngines(),
      { ...DEFAULT_ENGINE_FILTERS, query: "SN-ACC-ENG-1" },
      null,
    );
    assert.ok(engines.length >= 1);
  });
});

function getSpareAlive(id: string): boolean {
  return listSpareParts().some((p) => p.id === id);
}
