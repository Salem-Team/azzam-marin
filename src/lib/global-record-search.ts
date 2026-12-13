/**
 * Record search for the topbar palette: parties, masters and documents across
 * the system (items have their own search in `global-product-search.ts`).
 * Every hit opens the record by its stable id.
 */

import type { LucideIcon } from "lucide-react";
import {
  Anchor,
  Banknote,
  FileText,
  Handshake,
  Landmark,
  Receipt,
  RotateCcw,
  Ship,
  ShoppingCart,
  Truck,
  UserRound,
  Users,
  Wallet,
  Warehouse,
  Wrench,
} from "lucide-react";

import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { listCheques } from "@/lib/cheques-store";
import { listCustomers } from "@/lib/customers-store";
import { listExpenses } from "@/lib/expenses-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { listItems } from "@/lib/items-store";
import { listMarineEngines } from "@/lib/marine-engines-store";
import { listPartners } from "@/lib/partners-capital-store";
import { listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
import { listPurchaseReturns } from "@/lib/purchase-returns-store";
import { listQuotations } from "@/lib/quotations-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  bankAccountDetailsHref,
  cashboxDetailsHref,
  chequeDetailsHref,
  customerDetailsHref,
  expenseDetailsHref,
  importShipmentDetailsHref,
  marineEngineDetailsHref,
  partnerDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
  purchaseReturnDetailsHref,
  quotationDetailsHref,
  receiptPaymentDetailsHref,
  salesInvoiceDetailsHref,
  salespersonDetailsHref,
  salesReturnDetailsHref,
  sparePartDetailsHref,
  supplierDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { listSalesInvoices } from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { listSalespeople } from "@/lib/salespeople-store";
import { listSpareParts } from "@/lib/spare-parts-store";
import { listSuppliers } from "@/lib/suppliers-store";
import { listWarehouses } from "@/lib/warehouses-store";
import type { Locale } from "@/types/i18n";

export interface GlobalRecordHit {
  id: string;
  href: string;
  title: string;
  subtitle: string;
}

export interface GlobalRecordGroup {
  kind: string;
  label: string;
  icon: LucideIcon;
  hits: GlobalRecordHit[];
}

/** Lowercase + fold common Arabic letter variants so "احمد" finds "أحمد". */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[ً-ْـ]/g, "")
    .trim();
}

type Named = { nameEn: string; nameAr: string };

interface Source<T> {
  kind: string;
  label: { en: string; ar: string };
  icon: LucideIcon;
  list: () => readonly T[];
  fields: (row: T) => Array<string | null | undefined>;
  hit: (row: T) => GlobalRecordHit;
}

const source = <T,>(s: Source<T>) => s as unknown as Source<unknown>;

/** Searches every record source; `perGroup` hits per kind, groups in source order. */
export function searchGlobalRecords(query: string, locale: Locale, perGroup = 4): GlobalRecordGroup[] {
  const q = normalizeSearchText(query);
  if (!q) return [];

  const name = (r: Named | undefined) => (r ? (locale === "ar" ? r.nameAr || r.nameEn : r.nameEn || r.nameAr) : "");
  const customers = new Map(listCustomers().map((c) => [c.id, c]));
  const suppliers = new Map(listSuppliers().map((s) => [s.id, s]));
  const items = new Map(listItems().map((i) => [i.id, i]));
  const party = (id: string) => customers.get(id) ?? suppliers.get(id);
  const bothNames = (r: Named | undefined) => (r ? [r.nameEn, r.nameAr] : []);

  const sources: Source<unknown>[] = [
    source({
      kind: "customers", label: { en: "Customers", ar: "العملاء" }, icon: Users,
      list: listCustomers,
      fields: (c) => [c.code, c.nameEn, c.nameAr, c.phone],
      hit: (c) => ({ id: c.id, href: customerDetailsHref(c.id), title: name(c), subtitle: [c.code, c.phone].filter(Boolean).join(" · ") }),
    }),
    source({
      kind: "suppliers", label: { en: "Suppliers", ar: "الموردون" }, icon: Truck,
      list: listSuppliers,
      fields: (s) => [s.code, s.nameEn, s.nameAr, s.phone],
      hit: (s) => ({ id: s.id, href: supplierDetailsHref(s.id), title: name(s), subtitle: [s.code, s.phone].filter(Boolean).join(" · ") }),
    }),
    source({
      kind: "spare-parts", label: { en: "Spare parts", ar: "قطع الغيار" }, icon: Wrench,
      list: listSpareParts,
      fields: (p) => [p.partNumber, p.oemNumber, p.manufacturerPartNumber, ...bothNames(items.get(p.itemId))],
      hit: (p) => ({ id: p.id, href: sparePartDetailsHref(p.id), title: name(items.get(p.itemId)) || p.partNumber, subtitle: [p.partNumber, p.manufacturer].filter(Boolean).join(" · ") }),
    }),
    source({
      kind: "engines", label: { en: "Marine engines", ar: "المحركات البحرية" }, icon: Anchor,
      list: listMarineEngines,
      fields: (e) => [e.manufacturer, e.model, e.serialNumber],
      hit: (e) => ({ id: e.id, href: marineEngineDetailsHref(e.id), title: `${e.manufacturer} ${e.model}`.trim(), subtitle: e.serialNumber ?? "" }),
    }),
    source({
      kind: "sales-invoices", label: { en: "Sales invoices", ar: "فواتير المبيعات" }, icon: Receipt,
      list: listSalesInvoices,
      fields: (d) => [d.number, ...bothNames(customers.get(d.customerId))],
      hit: (d) => ({ id: d.id, href: salesInvoiceDetailsHref(d.id), title: d.number, subtitle: name(customers.get(d.customerId)) }),
    }),
    source({
      kind: "quotations", label: { en: "Quotations", ar: "عروض الأسعار" }, icon: FileText,
      list: listQuotations,
      fields: (d) => [d.number, ...bothNames(customers.get(d.customerId))],
      hit: (d) => ({ id: d.id, href: quotationDetailsHref(d.id), title: d.number, subtitle: name(customers.get(d.customerId)) }),
    }),
    source({
      kind: "sales-returns", label: { en: "Sales returns", ar: "مرتجعات المبيعات" }, icon: RotateCcw,
      list: listSalesReturns,
      fields: (d) => [d.number],
      hit: (d) => ({ id: d.id, href: salesReturnDetailsHref(d.id), title: d.number, subtitle: "" }),
    }),
    source({
      kind: "purchase-orders", label: { en: "Purchase orders", ar: "أوامر الشراء" }, icon: ShoppingCart,
      list: listPurchaseOrders,
      fields: (d) => [d.number, d.referenceNumber, ...bothNames(suppliers.get(d.supplierId))],
      hit: (d) => ({ id: d.id, href: purchaseOrderDetailsHref(d.id), title: d.number, subtitle: name(suppliers.get(d.supplierId)) }),
    }),
    source({
      kind: "purchase-invoices", label: { en: "Purchase invoices", ar: "فواتير المشتريات" }, icon: Receipt,
      list: listPurchaseInvoices,
      fields: (d) => [d.number, d.supplierInvoiceNumber, ...bothNames(suppliers.get(d.supplierId))],
      hit: (d) => ({ id: d.id, href: purchaseInvoiceDetailsHref(d.id), title: d.number, subtitle: name(suppliers.get(d.supplierId)) }),
    }),
    source({
      kind: "purchase-returns", label: { en: "Purchase returns", ar: "مرتجعات المشتريات" }, icon: RotateCcw,
      list: listPurchaseReturns,
      fields: (d) => [d.number, ...bothNames(suppliers.get(d.supplierId))],
      hit: (d) => ({ id: d.id, href: purchaseReturnDetailsHref(d.id), title: d.number, subtitle: name(suppliers.get(d.supplierId)) }),
    }),
    source({
      kind: "shipments", label: { en: "Import shipments", ar: "الشحنات" }, icon: Ship,
      list: listImportShipments,
      fields: (d) => [d.number, ...bothNames(suppliers.get(d.supplierId))],
      hit: (d) => ({ id: d.id, href: importShipmentDetailsHref(d.id), title: d.number, subtitle: name(suppliers.get(d.supplierId)) }),
    }),
    source({
      kind: "receipts-payments", label: { en: "Receipts & payments", ar: "المقبوضات والمدفوعات" }, icon: Banknote,
      list: listReceiptsPayments,
      fields: (d) => [d.number, ...bothNames(party(d.partyId))],
      hit: (d) => ({ id: d.id, href: receiptPaymentDetailsHref(d.id), title: d.number, subtitle: name(party(d.partyId)) }),
    }),
    source({
      kind: "cheques", label: { en: "Cheques", ar: "الشيكات" }, icon: Banknote,
      list: listCheques,
      fields: (d) => [d.number, ...bothNames(party(d.partyId))],
      hit: (d) => ({ id: d.id, href: chequeDetailsHref(d.id), title: d.number, subtitle: name(party(d.partyId)) }),
    }),
    source({
      kind: "expenses", label: { en: "Expenses", ar: "المصروفات" }, icon: Wallet,
      list: listExpenses,
      fields: (d) => [d.number],
      hit: (d) => ({ id: d.id, href: expenseDetailsHref(d.id), title: d.number, subtitle: "" }),
    }),
    source({
      kind: "warehouses", label: { en: "Warehouses", ar: "المخازن" }, icon: Warehouse,
      list: listWarehouses,
      fields: (w) => [w.code, w.nameEn, w.nameAr],
      hit: (w) => ({ id: w.id, href: warehouseDetailsHref(w.id), title: name(w), subtitle: w.code }),
    }),
    source({
      kind: "cashboxes", label: { en: "Cash boxes", ar: "الخزائن" }, icon: Wallet,
      list: listCashboxes,
      fields: (c) => [c.code, c.nameEn, c.nameAr],
      hit: (c) => ({ id: c.id, href: cashboxDetailsHref(c.id), title: name(c), subtitle: c.code }),
    }),
    source({
      kind: "banks", label: { en: "Bank accounts", ar: "الحسابات البنكية" }, icon: Landmark,
      list: listBankAccounts,
      fields: (b) => [b.code, b.nameEn, b.nameAr],
      hit: (b) => ({ id: b.id, href: bankAccountDetailsHref(b.id), title: name(b), subtitle: b.code }),
    }),
    source({
      kind: "partners", label: { en: "Partners", ar: "الشركاء" }, icon: Handshake,
      list: listPartners,
      fields: (p) => [p.code, p.nameEn, p.nameAr, p.phone],
      hit: (p) => ({ id: p.id, href: partnerDetailsHref(p.id), title: name(p), subtitle: p.code }),
    }),
    source({
      kind: "salespeople", label: { en: "Salespeople", ar: "المناديب" }, icon: UserRound,
      list: listSalespeople,
      fields: (p) => [p.code, p.nameEn, p.nameAr, p.phone],
      hit: (p) => ({ id: p.id, href: salespersonDetailsHref(p.id), title: name(p), subtitle: p.code }),
    }),
  ];

  const groups: GlobalRecordGroup[] = [];
  for (const s of sources) {
    const hits: GlobalRecordHit[] = [];
    for (const row of s.list()) {
      if (!s.fields(row).some((f) => f && normalizeSearchText(f).includes(q))) continue;
      hits.push(s.hit(row));
      if (hits.length >= perGroup) break;
    }
    if (hits.length) groups.push({ kind: s.kind, label: s.label[locale], icon: s.icon, hits });
  }
  return groups;
}
