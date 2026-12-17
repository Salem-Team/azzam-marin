/**
 * Full business-process journey — one continuous seed through Annex 01 cycles A–F
 * plus Annex 02 integration checkpoints (profit, cash flow, SPH, alerts, FY).
 * Frontend-only stores; does not claim server AuthZ / messaging / GL.
 */

import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { buildCashFlowStatement } from "@/lib/cash-flow-statement";
import { listSmartAlertFeed } from "@/lib/smart-alerts";
import { listSupplierPriceHistory } from "@/lib/supplier-price-history";
import {
  buildProfitByCustomer,
  buildProfitByItem,
  buildProfitReport,
  profitReportTotals,
} from "@/lib/profit-reports";
import { buildProfitabilityDashboard } from "@/lib/profitability-dashboard";
import {
  createFiscalYear,
  listFiscalYears,
  __resetFiscalYearsStoreForTests,
} from "@/lib/fiscal-years-store";
import {
  appendContribution,
  createPartner,
  EMPTY_PARTNER_FORM,
  listPartners,
  partnerStatement,
  __resetPartnersCapitalStoreForTests,
} from "@/lib/partners-capital-store";
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import {
  createCashbox,
  getCashboxById,
  listCashboxes,
  __resetCashboxesStoreForTests,
} from "@/lib/cashboxes-store";
import {
  createCustomer,
  EMPTY_CUSTOMER_FORM,
  getCustomerById,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  createGoodsReceipt,
  listGoodsReceipts,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  getStockQty,
  transferStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  getPurchaseOrderById,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  convertAcceptedQuotationToInvoice,
  createQuotation,
  markQuotationAccepted,
  markQuotationSent,
  quotationTotal,
  __resetQuotationsStoreForTests,
} from "@/lib/quotations-store";
import { downloadQuotationPdf } from "@/lib/quotation-pdf";
import {
  createReceiptPayment,
  postReceiptPayment,
  salesInvoiceReceiptOutstanding,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import {
  createSalesInvoice,
  getSalesInvoiceById,
  postSalesInvoice,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import {
  createSalesReturn,
  postSalesReturn,
  salesReturnFinancialCredit,
  __resetSalesReturnsStoreForTests,
} from "@/lib/sales-returns-store";
import {
  applyStocktakingSession,
  approveStocktakingSession,
  createStocktakingSession,
  getStocktakingSession,
  setStocktakingLineCount,
  submitStocktakingSession,
  __resetStocktakingStoreForTests,
} from "@/lib/stocktaking-store";
import { EMPTY_SUPPLIER_FORM } from "@/lib/suppliers/supplier-validation";
import {
  createSupplier,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import {
  createWarehouse,
  EMPTY_WAREHOUSE_FORM,
  __resetWarehousesStoreForTests,
} from "@/lib/warehouses-store";
import {
  listClientActivity,
  __resetClientActivityStoreForTests,
} from "@/lib/client-activity-store";
import { resolveDatePreset } from "@/lib/date-range";
import type { CustomerFormValues } from "@/types/customer";
import type { SupplierFormValues } from "@/types/supplier";
import type { WarehouseFormValues } from "@/types/warehouse";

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

function ensurePdfDom() {
  if (typeof globalThis.Blob === "undefined") {
    (globalThis as { Blob: new (parts?: BlobPart[], opts?: BlobPropertyBag) => Blob }).Blob =
      class FakeBlob {
        constructor(
          public parts: BlobPart[] = [],
          public opts?: BlobPropertyBag,
        ) {}
      } as unknown as typeof Blob;
  }
  if (typeof globalThis.URL === "undefined") {
    (globalThis as unknown as {
      URL: {
        createObjectURL: (obj: Blob | MediaSource) => string;
        revokeObjectURL: (url: string) => void;
      };
    }).URL = {
      createObjectURL: () => "blob:test",
      revokeObjectURL: () => undefined,
    };
  } else {
    if (typeof globalThis.URL.createObjectURL !== "function") {
      globalThis.URL.createObjectURL = () => "blob:test";
    }
    if (typeof globalThis.URL.revokeObjectURL !== "function") {
      globalThis.URL.revokeObjectURL = () => undefined;
    }
  }
  if (!globalThis.document) {
    (globalThis as { document: Document }).document = {
      body: {
        appendChild() {
          return null;
        },
        removeChild() {
          return null;
        },
      },
      createElement(tag: string) {
        if (tag === "a") {
          return { href: "", download: "", click() {}, style: {} };
        }
        return {};
      },
    } as unknown as Document;
  }
}

describe("full process journey A–F + Annex 02 integration", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetDocumentNumberingForTests();
    __resetClientActivityStoreForTests();
    __resetSuppliersStoreForTests([]);
    __resetCustomersStoreForTests([]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetCashboxesStoreForTests();
    __resetQuotationsStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
    __resetStocktakingStoreForTests();
    __resetFiscalYearsStoreForTests([]);
    __resetPartnersCapitalStoreForTests();
  });

  it("one continuous journey: enter masters → A→B→C→D→E→F → Annex02 checks", () => {
    // --- Enter system / masters (Annex 01 + FY Annex 02) ---
    const fy = createFiscalYear({
      code: "FY-JOURNEY",
      nameEn: "Journey FY",
      nameAr: "سنة الرحلة",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    });
    assert.equal(listFiscalYears().length, 1);
    assert.equal(fy.status, "open");

    const partner = createPartner({
      ...EMPTY_PARTNER_FORM,
      code: "PTR-JRN",
      nameEn: "Journey Partner",
      nameAr: "شريك الرحلة",
      status: "active",
    });
    appendContribution({
      partnerId: partner.id,
      amount: 10000,
      currency: "USD",
      contributionDate: "2026-01-15",
      status: "posted",
    });
    assert.equal(listPartners().length, 1);
    const stmt = partnerStatement(partner.id);
    assert.ok(stmt);
    // Partner statements are kept on an EGP base: USD capital converts at the dated FX rate.
    const capitalEgp = convertUsdToEgp(10000, "2026-01-15");
    assert.ok(capitalEgp != null && capitalEgp > 0);
    assert.equal(stmt!.capitalContributions, capitalEgp);
    assert.equal(stmt!.closingBalance, capitalEgp);

    const supplier = createSupplier({
      ...EMPTY_SUPPLIER_FORM,
      code: "SUP-JRN",
      nameEn: "Journey Supplier",
      nameAr: "مورد الرحلة",
      countryCode: "JP",
      category: "other",
      status: "active",
    } satisfies SupplierFormValues);
    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-JRN",
      nameEn: "Journey Customer",
      nameAr: "عميل الرحلة",
      countryCode: "EG",
      status: "active",
    } satisfies CustomerFormValues);
    const whA = createWarehouse({
      ...EMPTY_WAREHOUSE_FORM,
      code: "WH-J1",
      nameEn: "Journey WH 1",
      nameAr: "مخزن الرحلة 1",
      status: "active",
    } satisfies WarehouseFormValues);
    const whB = createWarehouse({
      ...EMPTY_WAREHOUSE_FORM,
      code: "WH-J2",
      nameEn: "Journey WH 2",
      nameAr: "مخزن الرحلة 2",
      status: "active",
    } satisfies WarehouseFormValues);
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-JRN",
      nameEn: "Journey Filter",
      nameAr: "فلتر الرحلة",
      status: "active",
      costUsd: "10",
      sellUsd: "25",
      minStock: "50",
    });

    // --- A Procurement: PO → GR → Stock → PI → AP → Payment → Cash ---
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      warehouseId: whA.id,
      orderDate: "2026-12-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "journey-a",
      lines: [{ itemId: item.id, quantity: "20", unitPrice: "12" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: whA.id,
      receiptDate: "2026-12-02",
      notes: "full",
      lines: [{ itemId: item.id, quantity: "20" }],
    });
    assert.equal(getStockQty(whA.id, item.id), 20);
    assert.equal(getPurchaseOrderById(po.id)!.status, "received");

    const grIds = listGoodsReceipts()
      .filter((g) => g.purchaseOrderId === po.id)
      .map((g) => g.id);
    const piDraft = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: grIds,
      supplierInvoiceNumber: "JRN-PI-1",
      invoiceDate: "2026-12-03",
      dueDate: "2026-12-31",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "20", unitPrice: "12" }],
    });
    const pi = postPurchaseInvoice(piDraft.id);
    assert.equal(pi.outstandingAmount, 240);

    // Fund via cashbox opening balance — never a fictitious customer receipt.
    const salesCustomerReceiptsBefore = customer.totalReceipts;
    const fundBox = createCashbox({
      code: "CB-JRN-FUND",
      nameEn: "Journey opening fund",
      nameAr: "تمويل افتتاحي",
      currency: "USD",
      status: "active",
      openingBalance: "240",
    });
    assert.equal(fundBox.balance, 240);
    postReceiptPayment(
      createReceiptPayment({
        type: "payment",
        partyType: "supplier",
        partyId: supplier.id,
        funding: "cashbox",
        cashboxId: fundBox.id,
        bankAccountId: "",
        amount: "240",
        currency: "USD",
        documentDate: "2026-12-04",
        notes: "pay PI",
        purchaseInvoiceId: pi.id,
      }).id,
    );
    assert.equal(getCashboxById(fundBox.id)?.balance, 0);
    assert.equal(getCustomerById(customer.id)?.totalReceipts, salesCustomerReceiptsBefore);
    assert.equal(
      buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!
        .outstandingUsd,
      0,
    );

    // Annex 02 Module 11 — supplier purchase price from PO
    const sph = listSupplierPriceHistory({
      itemId: item.id,
      supplierId: supplier.id,
    });
    assert.ok(
      sph.some((r) => r.unitPrice === 12 && r.supplierId === supplier.id),
      "SPH must capture PO unit price",
    );

    // --- B Sales: SI → stock↓ → AR → receipt → cash ---
    const inv = createSalesInvoice({
      customerId: customer.id,
      warehouseId: whA.id,
      invoiceDate: "2026-12-06",
      paymentMethod: "credit",
      currency: "USD",
      notes: "journey-b",
      lines: [
        { itemId: item.id, quantity: "5", unitPrice: "25", discount: "0" },
      ],
    });
    const postedSi = postSalesInvoice(inv.id);
    assert.equal(getStockQty(whA.id, item.id), 15);
    assert.equal(salesInvoiceReceiptOutstanding(postedSi.id), 125);

    const collectBoxId = listCashboxes()[0]!.id; // MAIN — receipt increases cash (valid collection)
    postReceiptPayment(
      createReceiptPayment({
        type: "receipt",
        partyType: "customer",
        partyId: customer.id,
        funding: "cashbox",
        cashboxId: collectBoxId,
        bankAccountId: "",
        amount: "125",
        currency: "USD",
        documentDate: "2026-12-06",
        notes: "collect SI",
        salesInvoiceId: postedSi.id,
      }).id,
    );
    assert.equal(salesInvoiceReceiptOutstanding(postedSi.id), 0);
    assert.equal(buildCustomerHistorySummary(customer.id).outstanding, 0);

    // Annex 02 Module 01/13 — profit + dashboard (estimate)
    const period = resolveDatePreset("thisYear", new Date("2026-12-15"));
    const profitRows = buildProfitReport(period);
    assert.ok(profitRows.some((r) => r.kind === "invoice"));
    const totals = profitReportTotals(profitRows);
    assert.equal(totals.netProfitAvailable, false);
    assert.ok(totals.revenue >= 125);
    const byItem = buildProfitByItem(period);
    assert.ok(byItem.some((r) => r.itemId === item.id));
    const byCust = buildProfitByCustomer(period);
    assert.ok(byCust.some((r) => r.customerId === customer.id));
    const dash = buildProfitabilityDashboard(period, "monthly");
    assert.equal(dash.netProfitAvailable, false);
    assert.ok(dash.totals.revenue >= 125);
    assert.ok(dash.dimensions.items.some((r) => r.itemId === item.id));

    // Annex 02 Module 02 — cash flow identity
    const cf = buildCashFlowStatement(period);
    assert.ok(cf.byCurrency.every((c) => c.formulaOk));
    const usd = cf.byCurrency.find((c) => c.currency === "USD");
    assert.ok(usd);
    assert.ok(
      Math.abs(usd!.closing - (usd!.opening + usd!.inflows - usd!.outflows)) <
        0.01,
    );

    // --- C Sales return ---
    const ret = createSalesReturn({
      invoiceId: postedSi.id,
      warehouseId: whA.id,
      returnDate: "2026-12-07",
      reason: "journey-return",
      notes: "",
      lines: [{ itemId: item.id, quantity: "1", condition: "sellable" }],
    });
    const credit = salesReturnFinancialCredit(ret);
    assert.ok(credit);
    assert.equal(credit!.amount, 25);
    const stockBeforeReturn = getStockQty(whA.id, item.id);
    postSalesReturn(ret.id);
    assert.equal(getStockQty(whA.id, item.id), stockBeforeReturn + 1);

    // --- D Quotation → PDF → convert ---
    ensurePdfDom();
    const q = createQuotation({
      customerId: customer.id,
      quoteDate: "2026-12-08",
      validUntil: "2026-12-31",
      currency: "USD",
      notes: "journey-d",
      lines: [
        { itemId: item.id, quantity: "1", unitPrice: "25", discount: "0" },
      ],
    });
    assert.ok(quotationTotal(q) > 0);
    downloadQuotationPdf({
      number: q.number,
      customerName: "Journey Customer",
      quoteDate: q.quoteDate,
      validUntil: q.validUntil,
      currency: q.currency,
      total: quotationTotal(q),
      notes: q.notes,
      lines: q.lines.map((l) => ({
        itemCode: item.itemCode,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discount: l.discount,
      })),
    });
    markQuotationSent(q.id);
    markQuotationAccepted(q.id);
    const converted = convertAcceptedQuotationToInvoice(q.id, {
      warehouseId: whA.id,
      paymentMethod: "credit",
    });
    assert.ok(getSalesInvoiceById(converted.invoice.id));

    // --- E Transfer ---
    const stockA = getStockQty(whA.id, item.id);
    transferStock({
      itemId: item.id,
      fromWarehouseId: whA.id,
      toWarehouseId: whB.id,
      qty: 2,
      reason: "journey-xfer",
    });
    assert.equal(getStockQty(whA.id, item.id), stockA - 2);
    assert.equal(getStockQty(whB.id, item.id), 2);

    // --- F Stocktaking on WH-B ---
    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: whB.id,
      scopeMode: "selected",
      itemIds: [item.id],
    });
    const live = getStocktakingSession(session.id)!;
    const line = live.lines.find((l) => l.itemId === item.id)!;
    setStocktakingLineCount(session.id, line.id, 3);
    submitStocktakingSession(session.id);
    approveStocktakingSession(session.id);
    applyStocktakingSession(session.id);
    assert.equal(getStockQty(whB.id, item.id), 3);

    // Annex 02 Module 09 — alerts from live stock (minStock 50 → low stock)
    const alerts = listSmartAlertFeed({ includeAcknowledged: true });
    assert.ok(
      alerts.some(
        (a) => a.type === "low_stock" && a.entityId === item.id,
      ),
      "low-stock alert must fire for journey item under minStock",
    );

    // Activity trail exists for journey mutations
    assert.ok(listClientActivity().length > 0);

    // Final stock conservation check (A + B)
    assert.equal(
      getStockQty(whA.id, item.id) + getStockQty(whB.id, item.id),
      stockA - 2 + 3,
    );
  });
});
