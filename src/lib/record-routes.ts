/** Canonical frontend record detail routes (mock-friendly, App Router). */

export function itemDetailsHref(itemCode: string): string {
  return `/items/${encodeURIComponent(itemCode)}`;
}

export function sparePartDetailsHref(id: string): string {
  return `/spare-parts/${encodeURIComponent(id)}`;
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

/** Quotations list — optional record highlight. */
export function quotationsHref(options?: { highlight?: string }): string {
  if (!options?.highlight) return "/quotations";
  return `/quotations?qt=${encodeURIComponent(options.highlight)}`;
}

/** Sales invoices list — optional record highlight (`?si=`). */
export function salesInvoicesHref(options?: { highlight?: string }): string {
  if (!options?.highlight) return "/sales-invoices";
  return `/sales-invoices?si=${encodeURIComponent(options.highlight)}`;
}

/** Sales returns list — optional record highlight (`?sr=`). */
export function salesReturnsHref(options?: { highlight?: string }): string {
  if (!options?.highlight) return "/sales-returns";
  return `/sales-returns?sr=${encodeURIComponent(options.highlight)}`;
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
