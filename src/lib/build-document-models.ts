import { tdx } from "@/i18n/document-export";
import type {
  DocumentExportModel,
  DocumentMetaField,
  DocumentTableColumn,
  DocumentTableRow,
} from "@/lib/document-export-model";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import {
  purchaseInvoiceLineTotal,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import {
  getSalesInvoiceById,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import {
  quotationLineNet,
  quotationTotal,
} from "@/lib/quotations-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { getCustomerById } from "@/lib/customers-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import type { GoodsReceiptRecord } from "@/lib/goods-receipts-store";
import type { Locale } from "@/types/i18n";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseOrderRecord } from "@/types/purchase-order";
import type { QuotationRecord } from "@/types/quotation";
import type { SalesInvoiceRecord, SalesReturnRecord } from "@/types/sales";

function money(
  amount: number,
  currency: "USD" | "EGP",
  locale: Locale,
): string {
  return formatMoney(amount, currency, locale);
}

/** Generic table/report → document model. */
export function buildTableDocumentModel(input: {
  documentId: string;
  title: string;
  subtitle?: string;
  kindLabel: string;
  statusLabel?: string;
  locale: Locale;
  meta?: DocumentMetaField[];
  columns: DocumentTableColumn[];
  rows: DocumentTableRow[];
  totals?: DocumentMetaField[];
  notes?: string;
  fileStem: string;
}): DocumentExportModel {
  return {
    documentId: input.documentId,
    title: input.title,
    subtitle: input.subtitle,
    kindLabel: input.kindLabel,
    statusLabel: input.statusLabel,
    locale: input.locale,
    meta: input.meta ?? [],
    columns: input.columns,
    rows: input.rows,
    totals: input.totals,
    notes: input.notes,
    fileStem: input.fileStem,
  };
}

export function buildPurchaseInvoiceDocument(
  invoice: PurchaseInvoiceRecord,
  locale: Locale,
): DocumentExportModel {
  const supplier = getSupplierById(invoice.supplierId);
  const po = invoice.purchaseOrderId
    ? getPurchaseOrderById(invoice.purchaseOrderId)
    : undefined;
  const lines = invoice.lines ?? [];
  const total = purchaseInvoiceTotal({ ...invoice, lines });
  const supplierName =
    (locale === "ar" ? supplier?.nameAr : supplier?.nameEn) ??
    invoice.supplierId;

  const columns: DocumentTableColumn[] = [
    {
      key: "item",
      label: locale === "ar" ? "الصنف" : "Item",
      align: "start",
    },
    {
      key: "qty",
      label: locale === "ar" ? "الكمية" : "Qty",
      align: "end",
    },
    {
      key: "price",
      label: locale === "ar" ? "سعر الوحدة" : "Unit price",
      align: "end",
    },
    {
      key: "lineTotal",
      label: locale === "ar" ? "إجمالي البند" : "Line total",
      align: "end",
    },
  ];

  const rows: DocumentTableRow[] = lines.map((line) => {
    const item = getItemById(line.itemId);
    const name =
      (locale === "ar" ? item?.nameAr : item?.nameEn) ?? line.itemId;
    const code = item?.itemCode ?? "";
    return {
      cells: {
        item: code ? `${name} (${code})` : name,
        qty: line.quantity,
        price: money(line.unitPrice, invoice.currency, locale),
        lineTotal: money(
          purchaseInvoiceLineTotal(line),
          invoice.currency,
          locale,
        ),
      },
    };
  });

  return buildTableDocumentModel({
    documentId: invoice.number,
    title: invoice.number,
    subtitle: invoice.supplierInvoiceNumber || undefined,
    kindLabel: locale === "ar" ? "فاتورة مشتريات" : "Purchase Invoice",
    statusLabel: invoice.status,
    locale,
    meta: [
      {
        label: locale === "ar" ? "المورد" : "Supplier",
        value: supplierName,
      },
      {
        label: locale === "ar" ? "أمر الشراء" : "Purchase order",
        value: po?.number ?? invoice.purchaseOrderId ?? "—",
      },
      {
        label: locale === "ar" ? "تاريخ الفاتورة" : "Invoice date",
        value: formatIsoDate(invoice.invoiceDate || "", locale),
      },
      {
        label: locale === "ar" ? "تاريخ الاستحقاق" : "Due date",
        value: formatIsoDate(invoice.dueDate || "", locale),
      },
      {
        label: locale === "ar" ? "طريقة الدفع" : "Payment",
        value: String(invoice.paymentMethod ?? "credit"),
      },
      {
        label: locale === "ar" ? "العملة" : "Currency",
        value: invoice.currency,
      },
    ],
    columns,
    rows,
    totals: [
      {
        label: tdx(locale, "dx.total"),
        value: money(total, invoice.currency, locale),
      },
    ],
    notes: invoice.notes,
    fileStem: `azzam-marine-${invoice.number}`,
  });
}

export function buildSalesInvoiceDocument(
  invoice: SalesInvoiceRecord,
  locale: Locale,
): DocumentExportModel {
  const customer = getCustomerById(invoice.customerId);
  const warehouse = getWarehouseById(invoice.warehouseId);
  const total = salesInvoiceTotal(invoice);
  const customerName =
    (locale === "ar" ? customer?.nameAr : customer?.nameEn) ??
    invoice.customerId;

  const columns: DocumentTableColumn[] = [
    {
      key: "item",
      label: locale === "ar" ? "الصنف" : "Item",
      align: "start",
    },
    {
      key: "qty",
      label: locale === "ar" ? "الكمية" : "Qty",
      align: "end",
    },
    {
      key: "price",
      label: locale === "ar" ? "سعر الوحدة" : "Unit price",
      align: "end",
    },
    {
      key: "discount",
      label: locale === "ar" ? "خصم" : "Discount",
      align: "end",
    },
    {
      key: "lineTotal",
      label: locale === "ar" ? "إجمالي البند" : "Line total",
      align: "end",
    },
  ];

  const rows: DocumentTableRow[] = invoice.lines.map((line) => {
    const name =
      (locale === "ar" ? line.descriptionAr : line.descriptionEn) ||
      getItemById(line.itemId)?.[
        locale === "ar" ? "nameAr" : "nameEn"
      ] ||
      line.itemId;
    const code = line.itemCode || getItemById(line.itemId)?.itemCode || "";
    return {
      cells: {
        item: code ? `${name} (${code})` : name,
        qty: line.quantity,
        price: money(line.unitPrice, invoice.currency, locale),
        discount: money(line.discount, invoice.currency, locale),
        lineTotal: money(
          salesInvoiceLineNet(line),
          invoice.currency,
          locale,
        ),
      },
    };
  });

  return buildTableDocumentModel({
    documentId: invoice.number,
    title: invoice.number,
    kindLabel: locale === "ar" ? "فاتورة مبيعات" : "Sales Invoice",
    statusLabel: invoice.status,
    locale,
    meta: [
      {
        label: locale === "ar" ? "العميل" : "Customer",
        value: customerName,
      },
      {
        label: locale === "ar" ? "المخزن" : "Warehouse",
        value:
          (locale === "ar" ? warehouse?.nameAr : warehouse?.nameEn) ??
          invoice.warehouseId,
      },
      {
        label: locale === "ar" ? "تاريخ الفاتورة" : "Invoice date",
        value: formatIsoDate(invoice.invoiceDate, locale),
      },
      {
        label: locale === "ar" ? "طريقة الدفع" : "Payment",
        value: invoice.paymentMethod,
      },
      {
        label: locale === "ar" ? "العملة" : "Currency",
        value: invoice.currency,
      },
    ],
    columns,
    rows,
    totals: [
      {
        label: tdx(locale, "dx.total"),
        value: money(total, invoice.currency, locale),
      },
    ],
    notes: invoice.notes,
    fileStem: `azzam-marine-${invoice.number}`,
  });
}

export function buildPurchaseOrderDocument(
  order: PurchaseOrderRecord,
  locale: Locale,
): DocumentExportModel {
  const supplier = getSupplierById(order.supplierId);
  const supplierName =
    (locale === "ar" ? supplier?.nameAr : supplier?.nameEn) ??
    order.supplierId;
  const total = order.lines.reduce(
    (sum, line) => sum + line.quantity * line.unitPrice,
    0,
  );

  const columns: DocumentTableColumn[] = [
    {
      key: "item",
      label: locale === "ar" ? "الصنف" : "Item",
      align: "start",
    },
    {
      key: "qty",
      label: locale === "ar" ? "الكمية" : "Qty",
      align: "end",
    },
    {
      key: "price",
      label: locale === "ar" ? "سعر الوحدة" : "Unit price",
      align: "end",
    },
    {
      key: "lineTotal",
      label: locale === "ar" ? "إجمالي البند" : "Line total",
      align: "end",
    },
  ];

  const rows: DocumentTableRow[] = order.lines.map((line) => {
    const item = getItemById(line.itemId);
    const name =
      (locale === "ar" ? item?.nameAr : item?.nameEn) ?? line.itemId;
    const code = item?.itemCode ?? "";
    return {
      cells: {
        item: code ? `${name} (${code})` : name,
        qty: line.quantity,
        price: money(line.unitPrice, order.currency, locale),
        lineTotal: money(
          line.quantity * line.unitPrice,
          order.currency,
          locale,
        ),
      },
    };
  });

  return buildTableDocumentModel({
    documentId: order.number,
    title: order.number,
    subtitle: order.referenceNumber || undefined,
    kindLabel: locale === "ar" ? "أمر شراء" : "Purchase Order",
    statusLabel: order.status,
    locale,
    meta: [
      {
        label: locale === "ar" ? "المورد" : "Supplier",
        value: supplierName,
      },
      {
        label: locale === "ar" ? "تاريخ الأمر" : "Order date",
        value: formatIsoDate(order.orderDate, locale),
      },
      {
        label: locale === "ar" ? "التوريد المتوقع" : "Expected delivery",
        value: formatIsoDate(order.expectedDeliveryDate, locale),
      },
      {
        label: locale === "ar" ? "العملة" : "Currency",
        value: order.currency,
      },
    ],
    columns,
    rows,
    totals: [
      {
        label: tdx(locale, "dx.total"),
        value: money(total, order.currency, locale),
      },
    ],
    notes: order.notes,
    fileStem: `azzam-marine-${order.number}`,
  });
}

export function buildQuotationDocument(
  quotation: QuotationRecord,
  locale: Locale,
): DocumentExportModel {
  const customer = getCustomerById(quotation.customerId);
  const customerName =
    (locale === "ar" ? customer?.nameAr : customer?.nameEn) ??
    quotation.customerId;
  const total = quotationTotal(quotation);

  const columns: DocumentTableColumn[] = [
    {
      key: "item",
      label: locale === "ar" ? "الصنف" : "Item",
      align: "start",
    },
    {
      key: "qty",
      label: locale === "ar" ? "الكمية" : "Qty",
      align: "end",
    },
    {
      key: "price",
      label: locale === "ar" ? "سعر الوحدة" : "Unit price",
      align: "end",
    },
    {
      key: "discount",
      label: locale === "ar" ? "خصم" : "Discount",
      align: "end",
    },
    {
      key: "lineTotal",
      label: locale === "ar" ? "إجمالي البند" : "Line total",
      align: "end",
    },
  ];

  const rows: DocumentTableRow[] = quotation.lines.map((line) => {
    const name =
      (locale === "ar" ? line.descriptionAr : line.descriptionEn) ||
      line.itemCode ||
      line.itemId;
    const code = line.itemCode || "";
    return {
      cells: {
        item: code ? `${name} (${code})` : name,
        qty: line.quantity,
        price: money(line.unitPrice, quotation.currency, locale),
        discount: money(line.discount, quotation.currency, locale),
        lineTotal: money(
          quotationLineNet(line),
          quotation.currency,
          locale,
        ),
      },
    };
  });

  return buildTableDocumentModel({
    documentId: quotation.number,
    title: quotation.number,
    kindLabel: locale === "ar" ? "عرض سعر" : "Quotation",
    statusLabel: quotation.status,
    locale,
    meta: [
      {
        label: locale === "ar" ? "العميل" : "Customer",
        value: customerName,
      },
      {
        label: locale === "ar" ? "تاريخ العرض" : "Quote date",
        value: formatIsoDate(quotation.quoteDate, locale),
      },
      {
        label: locale === "ar" ? "صالح حتى" : "Valid until",
        value: formatIsoDate(quotation.validUntil, locale),
      },
      {
        label: locale === "ar" ? "العملة" : "Currency",
        value: quotation.currency,
      },
    ],
    columns,
    rows,
    totals: [
      {
        label: tdx(locale, "dx.total"),
        value: money(total, quotation.currency, locale),
      },
    ],
    notes: quotation.notes,
    fileStem: `azzam-marine-${quotation.number}`,
  });
}

export function buildSalesReturnDocument(
  ret: SalesReturnRecord,
  locale: Locale,
): DocumentExportModel {
  const invoice = getSalesInvoiceById(ret.invoiceId);
  const warehouse = getWarehouseById(ret.warehouseId);
  const currency = ret.financialCurrency ?? invoice?.currency ?? "EGP";

  const columns: DocumentTableColumn[] = [
    {
      key: "item",
      label: locale === "ar" ? "الصنف" : "Item",
      align: "start",
    },
    {
      key: "qty",
      label: locale === "ar" ? "الكمية" : "Qty",
      align: "end",
    },
    {
      key: "condition",
      label: locale === "ar" ? "الحالة" : "Condition",
      align: "start",
    },
  ];

  const rows: DocumentTableRow[] = ret.lines.map((line) => {
    const item = getItemById(line.itemId);
    const name =
      (locale === "ar" ? item?.nameAr : item?.nameEn) ?? line.itemId;
    const code = item?.itemCode ?? "";
    return {
      cells: {
        item: code ? `${name} (${code})` : name,
        qty: line.quantity,
        condition: line.condition,
      },
    };
  });

  return buildTableDocumentModel({
    documentId: ret.number,
    title: ret.number,
    kindLabel: locale === "ar" ? "مرتجع مبيعات" : "Sales Return",
    statusLabel: ret.status,
    locale,
    meta: [
      {
        label: locale === "ar" ? "الفاتورة" : "Invoice",
        value: invoice?.number ?? ret.invoiceId,
      },
      {
        label: locale === "ar" ? "المخزن" : "Warehouse",
        value:
          (locale === "ar" ? warehouse?.nameAr : warehouse?.nameEn) ??
          ret.warehouseId,
      },
      {
        label: locale === "ar" ? "تاريخ المرتجع" : "Return date",
        value: formatIsoDate(ret.returnDate, locale),
      },
      {
        label: locale === "ar" ? "السبب" : "Reason",
        value: ret.reason || "—",
      },
    ],
    columns,
    rows,
    totals:
      ret.financialCreditAmount != null
        ? [
            {
              label: locale === "ar" ? "قيمة الائتمان" : "Credit amount",
              value: money(ret.financialCreditAmount, currency, locale),
            },
          ]
        : undefined,
    notes: ret.notes,
    fileStem: `azzam-marine-${ret.number}`,
  });
}

export function buildGoodsReceiptDocument(
  receipt: GoodsReceiptRecord,
  locale: Locale,
): DocumentExportModel {
  const po = getPurchaseOrderById(receipt.purchaseOrderId);
  const warehouse = getWarehouseById(receipt.warehouseId);
  const currency = po?.currency ?? "USD";

  const columns: DocumentTableColumn[] = [
    {
      key: "item",
      label: locale === "ar" ? "الصنف" : "Item",
      align: "start",
    },
    {
      key: "qty",
      label: locale === "ar" ? "الكمية" : "Qty",
      align: "end",
    },
    {
      key: "cost",
      label: locale === "ar" ? "تكلفة الوحدة" : "Unit cost",
      align: "end",
    },
    {
      key: "lineTotal",
      label: locale === "ar" ? "الإجمالي" : "Line total",
      align: "end",
    },
  ];

  let total = 0;
  const rows: DocumentTableRow[] = receipt.lines.map((line) => {
    const item = getItemById(line.itemId);
    const name =
      (locale === "ar" ? item?.nameAr : item?.nameEn) ?? line.itemId;
    const code = item?.itemCode ?? "";
    const lineTotal = line.quantity * line.unitCost;
    total += lineTotal;
    return {
      cells: {
        item: code ? `${name} (${code})` : name,
        qty: line.quantity,
        cost: money(line.unitCost, currency, locale),
        lineTotal: money(lineTotal, currency, locale),
      },
    };
  });

  return buildTableDocumentModel({
    documentId: receipt.number,
    title: receipt.number,
    kindLabel: locale === "ar" ? "إذن استلام" : "Goods Receipt",
    locale,
    meta: [
      {
        label: locale === "ar" ? "أمر الشراء" : "Purchase order",
        value: po?.number ?? receipt.purchaseOrderId,
      },
      {
        label: locale === "ar" ? "المخزن" : "Warehouse",
        value:
          (locale === "ar" ? warehouse?.nameAr : warehouse?.nameEn) ??
          receipt.warehouseId,
      },
      {
        label: locale === "ar" ? "تاريخ الاستلام" : "Receipt date",
        value: formatIsoDate(receipt.receiptDate, locale),
      },
    ],
    columns,
    rows,
    totals: [
      {
        label: tdx(locale, "dx.total"),
        value: money(total, currency, locale),
      },
    ],
    notes: receipt.notes,
    fileStem: `azzam-marine-${receipt.number}`,
  });
}
