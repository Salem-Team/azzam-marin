/** Canonical frontend record detail routes (mock-friendly, App Router). */

export function itemDetailsHref(itemCode: string): string {
  return `/items/${encodeURIComponent(itemCode)}`;
}

export function sparePartDetailsHref(id: string): string {
  return `/spare-parts/${encodeURIComponent(id)}`;
}

/** Cross-reference profile of one spare part; `alt` opens that relationship's comparison. */
export function crossReferenceDetailsHref(
  partId: string,
  options?: { alt?: string; tab?: string },
): string {
  const params = new URLSearchParams();
  if (options?.tab) params.set("tab", options.tab);
  if (options?.alt) params.set("alt", options.alt);
  const qs = params.toString();
  return `/cross-reference/${encodeURIComponent(partId)}${qs ? `?${qs}` : ""}`;
}

export function marineEngineDetailsHref(id: string): string {
  return `/marine-engines/${encodeURIComponent(id)}`;
}

/**
 * Legacy helper used by low-stock / older mocks keyed by part number.
 * Prefers spare-part detail when a part match exists; otherwise item by part number.
 */
export function productDetailsHref(partNumber: string): string {
  return `/products/${encodeURIComponent(partNumber)}`;
}

export function purchaseOrderDetailsHref(id: string): string {
  return `/purchase-orders/${encodeURIComponent(id)}`;
}

/** Goods receipts list — optional PO deep-link for create / filter. */
export function goodsReceiptsHref(options?: {
  po?: string;
  highlight?: string;
}): string {
  const params = new URLSearchParams();
  if (options?.po) params.set("po", options.po);
  if (options?.highlight) params.set("gr", options.highlight);
  const qs = params.toString();
  return qs ? `/goods-receipts?${qs}` : "/goods-receipts";
}

/** Goods receipt record page (`/goods-receipts/[id]`). */
export function goodsReceiptDetailsHref(id: string): string {
  return `/goods-receipts/${encodeURIComponent(id)}`;
}

/** Import shipments list — optional shipment highlight. */
export function importShipmentsHref(options?: {
  shipment?: string;
  po?: string;
}): string {
  const params = new URLSearchParams();
  if (options?.shipment) params.set("shipment", options.shipment);
  if (options?.po) params.set("po", options.po);
  const qs = params.toString();
  return qs ? `/import-shipments?${qs}` : "/import-shipments";
}

export function importShipmentDetailsHref(id: string): string {
  return `/import-shipments/${encodeURIComponent(id)}`;
}

/** Container record (Annex 02 Module 06) — same record id as the import shipment. */
export function containerDetailsHref(id: string): string {
  return `/containers/${encodeURIComponent(id)}`;
}

export function purchaseInvoiceDetailsHref(id: string): string {
  return `/purchase-invoices/${encodeURIComponent(id)}`;
}

/** Purchase invoices list — optional PO deep-link / direct create open. */
export function purchaseInvoicesHref(options?: {
  po?: string;
  highlight?: string;
  /** Open the direct purchase-invoice create wizard. */
  create?: boolean;
}): string {
  const params = new URLSearchParams();
  if (options?.po) params.set("po", options.po);
  if (options?.highlight) params.set("pi", options.highlight);
  if (options?.create) params.set("create", "1");
  const qs = params.toString();
  return qs ? `/purchase-invoices?${qs}` : "/purchase-invoices";
}

export function supplierPaymentDetailsHref(id: string): string {
  return `/supplier-payments/${encodeURIComponent(id)}`;
}

/** Receipts & payments list — optional voucher highlight (`?rp=`). */
export function receiptsPaymentsHref(options?: {
  highlight?: string;
  create?: "receipt" | "payment";
  purchaseInvoiceId?: string;
  salesInvoiceId?: string;
}): string {
  const params = new URLSearchParams();
  if (options?.highlight) params.set("rp", options.highlight);
  if (options?.create) params.set("create", options.create);
  if (options?.purchaseInvoiceId) params.set("pi", options.purchaseInvoiceId);
  if (options?.salesInvoiceId) params.set("si", options.salesInvoiceId);
  const qs = params.toString();
  return qs ? `/receipts-payments?${qs}` : "/receipts-payments";
}

/** Stock transfers list — optional transfer highlight (`?xfer=`). */
export function stockTransfersListHref(options?: {
  highlight?: string;
}): string {
  if (!options?.highlight) return "/stock-transfers";
  return `/stock-transfers?xfer=${encodeURIComponent(options.highlight)}`;
}

export function supplierDetailsHref(
  id: string,
  options?: { tab?: string },
): string {
  const base = `/suppliers/${encodeURIComponent(id)}`;
  if (!options?.tab) return base;
  return `${base}?tab=${encodeURIComponent(options.tab)}`;
}

export function customerDetailsHref(
  id: string,
  options?: { tab?: string },
): string {
  const base = `/customers/${encodeURIComponent(id)}`;
  if (!options?.tab) return base;
  return `${base}?tab=${encodeURIComponent(options.tab)}`;
}

export function partnerDetailsHref(
  id: string,
  options?: { tab?: string },
): string {
  const base = `/partners/${encodeURIComponent(id)}`;
  if (!options?.tab) return base;
  return `${base}?tab=${encodeURIComponent(options.tab)}`;
}

/** Quotation record page (`/quotations/[id]`). */
export function quotationDetailsHref(id: string): string {
  return `/quotations/${encodeURIComponent(id)}`;
}

/** Quotations hub, or one quotation's record page when `highlight` is set. */
export function quotationsHref(options?: { highlight?: string }): string {
  if (!options?.highlight) return "/quotations";
  return quotationDetailsHref(options.highlight);
}

/** Sales invoices list — optional record highlight (`?si=`). */
/** Sales invoice record page (`/sales-invoices/[id]`). */
export function salesInvoiceDetailsHref(
  id: string,
  options?: { tab?: string },
): string {
  const base = `/sales-invoices/${encodeURIComponent(id)}`;
  if (!options?.tab) return base;
  return `${base}?tab=${encodeURIComponent(options.tab)}`;
}

/** Sales invoices list, or one invoice's record page when `highlight` is set. */
export function salesInvoicesHref(options?: { highlight?: string }): string {
  if (!options?.highlight) return "/sales-invoices";
  return salesInvoiceDetailsHref(options.highlight);
}

/** Sales return record page (`/sales-returns/[id]`). */
export function salesReturnDetailsHref(id: string): string {
  return `/sales-returns/${encodeURIComponent(id)}`;
}

/** Sales returns hub, or one return's record page when `highlight` is set. */
export function salesReturnsHref(options?: { highlight?: string; invoiceId?: string }): string {
  if (options?.highlight) return salesReturnDetailsHref(options.highlight);
  if (options?.invoiceId) return `/sales-returns?invoice=${encodeURIComponent(options.invoiceId)}`;
  return "/sales-returns";
}

/** Stock movement record page (`/stock-movements/[id]`) — keyed by `StockMovement.id`. */
export function stockMovementDetailsHref(id: string): string {
  return `/stock-movements/${encodeURIComponent(id)}`;
}

/**
 * Stock transfer document page (`/stock-transfers/[id]`).
 * Document id = batch `referenceId` for multi-line transfers, else the pair's transfer key
 * (`operationId` without `:out`), else the out-movement id.
 */
export function stockTransferDetailsHref(id: string): string {
  return `/stock-transfers/${encodeURIComponent(id)}`;
}

export function stocktakingDetailsHref(id: string): string {
  return `/stocktaking/${encodeURIComponent(id)}`;
}

export function warehouseDetailsHref(
  id: string,
  options?: { tab?: string },
): string {
  const base = `/warehouses/${encodeURIComponent(id)}`;
  if (!options?.tab) return base;
  return `${base}?tab=${encodeURIComponent(options.tab)}`;
}

export function decodeRecordParam(param: string): string {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

/** System Settings → user record (stable settings user id). */
export function settingsUserDetailsHref(id: string): string {
  return `/settings/users/${encodeURIComponent(id)}`;
}

/** Cashbox details + statement (Annex 01 §10.1). */
export function cashboxDetailsHref(id: string): string {
  return `/cashboxes/${encodeURIComponent(id)}`;
}

/** Bank account details + statement (Annex 01 §10.2). */
export function bankAccountDetailsHref(id: string): string {
  return `/bank-accounts/${encodeURIComponent(id)}`;
}

/** Receipt / payment voucher details. */
export function receiptPaymentDetailsHref(id: string): string {
  return `/receipts-payments/${encodeURIComponent(id)}`;
}

/** Purchase return to supplier (Annex 03 TA3-PRT-06). */
/** Settlement discount record (TA3-SDS). */
export function chequeDetailsHref(id: string): string {
  return `/cheques/${encodeURIComponent(id)}`;
}

export function treasuryVoucherDetailsHref(id: string): string {
  return `/treasury-vouchers/${encodeURIComponent(id)}`;
}

export function settlementDiscountDetailsHref(id: string): string {
  return `/settlement-discounts/${encodeURIComponent(id)}`;
}

export function purchaseReturnDetailsHref(id: string): string {
  return `/purchase-returns/${encodeURIComponent(id)}`;
}

/** Operating expense voucher (Annex 03 TA3-EXP-06). */
export function expenseDetailsHref(id: string): string {
  return `/expenses/${encodeURIComponent(id)}`;
}

/** Fiscal year details, close and opening balances (Annex 02 §4–§5). */
export function fiscalYearDetailsHref(id: string): string {
  return `/fiscal-years/${encodeURIComponent(id)}`;
}

/** Approval request record page (TA2-APW-03). */
export function approvalRequestDetailsHref(id: string): string {
  return `/approvals/${encodeURIComponent(id)}`;
}

/** Approval rule record page (TA2-APW-01). */
export function approvalRuleDetailsHref(id: string): string {
  return `/approvals/rules/${encodeURIComponent(id)}`;
}

/** Import cost worksheet record page (Annex 01 §6.3 / §33). */
export function importCostDetailsHref(id: string): string {
  return `/import-costs/${encodeURIComponent(id)}`;
}

/** Sales report filters carried between the report hub and its drill-downs. */
export interface SalesReportQuery {
  from?: string;
  to?: string;
  warehouseId?: string;
  salespersonId?: string;
  currency?: "USD" | "EGP";
}

function salesReportSearch(q?: SalesReportQuery, withRange = true): string {
  if (!q) return "";
  const p = new URLSearchParams();
  if (withRange && q.from) p.set("from", q.from);
  if (withRange && q.to) p.set("to", q.to);
  if (q.warehouseId) p.set("wh", q.warehouseId);
  if (q.salespersonId) p.set("sp", q.salespersonId);
  if (q.currency && q.currency !== "EGP") p.set("cur", q.currency);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Sales reports hub (Annex 01 §تقارير المبيعات, TA-11-01/02). */
export function salesReportsHref(q?: SalesReportQuery): string {
  return `/reports/sales${salesReportSearch(q)}`;
}

/** Customer sales report drill-down (TA-11-02 by customer). */
export function salesReportCustomerHref(customerId: string, q?: SalesReportQuery): string {
  return `/reports/sales/customers/${encodeURIComponent(customerId)}${salesReportSearch(q)}`;
}

/** Item sales report drill-down (TA-11-02 by item). */
export function salesReportItemHref(itemId: string, q?: SalesReportQuery): string {
  return `/reports/sales/items/${encodeURIComponent(itemId)}${salesReportSearch(q)}`;
}

/** Period sales report — key `YYYY-MM-DD` · `YYYY-Www` · `YYYY-MM` · `YYYY` (TA-11-01). */
export function salesReportPeriodHref(periodKey: string, q?: SalesReportQuery): string {
  return `/reports/sales/periods/${encodeURIComponent(periodKey)}${salesReportSearch(q, false)}`;
}

/**
 * Supplier purchase price record — one item × supplier price line (TA2-SPH-02-04).
 * `currency` preselects the line when the pair is priced in both currencies.
 */
export function supplierPurchasePriceDetailsHref(
  itemId: string,
  supplierId: string,
  currency?: "USD" | "EGP",
): string {
  const base = `/supplier-purchase-prices/${encodeURIComponent(`${itemId}~${supplierId}`)}`;
  return currency ? `${base}?cur=${currency}` : base;
}

/** Audit log entry record page (Annex 01 §34) — keyed by the activity event id. */
export function auditEntryDetailsHref(id: string): string {
  return `/audit-log/${encodeURIComponent(id)}`;
}

/** Audit log hub with filters pre-applied (record trail / user / review state). */
export function auditLogHref(options?: { entityType?: string; entityId?: string; actor?: string; review?: string }): string {
  const p = new URLSearchParams();
  if (options?.entityType) p.set("type", options.entityType);
  if (options?.entityId) p.set("record", options.entityId);
  if (options?.actor) p.set("actor", options.actor);
  if (options?.review) p.set("review", options.review);
  const qs = p.toString();
  return qs ? `/audit-log?${qs}` : "/audit-log";
}

/** Price list record page (Annex 01 §27). */
export function priceListDetailsHref(id: string, options?: { tab?: string; item?: string }): string {
  const p = new URLSearchParams();
  if (options?.tab) p.set("tab", options.tab);
  if (options?.item) p.set("item", options.item);
  const qs = p.toString();
  const base = `/price-lists/${encodeURIComponent(id)}`;
  return qs ? `${base}?${qs}` : base;
}

/** Exchange rate record page (Annex 01 §28). */
export function exchangeRateDetailsHref(id: string): string {
  return `/exchange-rates/${encodeURIComponent(id)}`;
}

/** Bulk price update job record page (Annex 01 §30). */
export function bulkPriceUpdateDetailsHref(id: string): string {
  return `/bulk-price-updates/${encodeURIComponent(id)}`;
}

/** Automatic repricing rule record page (Annex 01 §29). */
export function autoRepriceRuleDetailsHref(id: string): string {
  return `/automatic-repricing/${encodeURIComponent(id)}`;
}

/** Price history entry record page (Annex 01 §31). */
export function priceHistoryEntryDetailsHref(id: string): string {
  return `/price-history/${encodeURIComponent(id)}`;
}

/** Smart alert record page (TA2-SAN-02-02) — key is URL-encoded. */
export function alertDetailsHref(key: string): string {
  return `/alerts/${encodeURIComponent(key)}`;
}

/** Smart alert rule record page (TA2-SAN-02-05). */
export function alertRuleDetailsHref(id: string): string {
  return `/alerts/rules/${encodeURIComponent(id)}`;
}

/** Treasury transfer / currency conversion record (TA3-TFX). */
export function treasuryTransferDetailsHref(id: string): string {
  return `/treasury-transfers/${encodeURIComponent(id)}`;
}

/** Salesperson record (TA3-SLP). */
export function salespersonDetailsHref(id: string): string {
  return `/salespeople/${encodeURIComponent(id)}`;
}

/** Saved net-worth snapshot (TA3-NWS). */
export function netWorthSnapshotHref(id: string): string {
  return `/net-worth/${encodeURIComponent(id)}`;
}

export function stockPermitDetailsHref(id: string): string {
  return `/stock-permits/${encodeURIComponent(id)}`;
}
