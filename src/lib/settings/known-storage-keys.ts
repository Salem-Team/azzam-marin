import { ITEMS_STORAGE_KEY } from "@/lib/items/item-persist";
import { ITEM_SUPPLIER_STORAGE_KEY } from "@/lib/item-suppliers/item-supplier-persist";
import { MARINE_ENGINES_STORAGE_KEY } from "@/lib/marine-engines/marine-engine-persist";
import { PREFERENCES_STORAGE_KEY } from "@/lib/preferences";
import { SPARE_PARTS_STORAGE_KEY } from "@/lib/spare-parts/spare-part-persist";
import { SUPPLIER_DOCS_META_KEY } from "@/lib/suppliers/supplier-documents";
import { SUPPLIER_AUDIT_KEY } from "@/lib/suppliers/supplier-audit";
import { SUPPLIERS_STORAGE_KEY } from "@/lib/suppliers/supplier-persist";

/** Catalog of localStorage keys the ERP may persist — used for honest browser backup. */
export const KNOWN_ERP_STORAGE_KEYS: readonly string[] = [
  PREFERENCES_STORAGE_KEY,
  ITEMS_STORAGE_KEY,
  SPARE_PARTS_STORAGE_KEY,
  MARINE_ENGINES_STORAGE_KEY,
  ITEM_SUPPLIER_STORAGE_KEY,
  SUPPLIERS_STORAGE_KEY,
  SUPPLIER_DOCS_META_KEY,
  SUPPLIER_AUDIT_KEY,
  "azzam-marine:customers:v1",
  "azzam-marine:purchase-orders:v1",
  "azzam-marine:goods-receipts:v1",
  "azzam-marine:import-shipments:v1",
  "azzam-marine:import-costs:v1",
  "azzam-marine:purchase-invoices:v1",
  "azzam-marine:engine-compatibility:v1",
  "azzam-marine:warehouses:v1",
  "azzam-marine:warehouse-stock:v1",
  "azzam-marine:stocktaking:v1",
  "azzam-marine:sales-invoices:v1",
  "azzam-marine:sales-returns:v1",
  "azzam-marine:receipts-payments:v1",
  "azzam-marine:expenses:v1",
  "azzam-marine:settlement-discounts:v1",
  "azzam-marine:treasury-vouchers:v1",
  "azzam-marine:cheques:v1",
  "azzam-marine:treasury-transfers:v1",
  "azzam-marine:stock-permits:v1",
  "azzam-marine:fx-doc-rates:v1",
  "azzam-marine:salespeople:v1",
  "azzam-marine:job-titles:v1",
  "azzam-marine:net-worth-snapshots:v1",
  "azzam-marine:pos-last-receipt:v1",
  "azzam-marine:purchase-returns:v1",
  "azzam-marine:expense-types:v1",
  "azzam-marine:cashboxes:v1",
  "azzam-marine:bank-accounts:v1",
  "azzam-marine:exchange-rates:v1",
  "azzam-marine:client-activity:v1",
  "azzam-marine:audit-reviews:v1",
  "azzam-marine:settings:company:v1",
  "azzam-marine:settings:document-numbering:v1",
  "azzam-marine:settings:users:v1",
  "azzam-marine:settings:hardware:v1",
  "azzam-marine:smart-alerts-state:v1",
  "azzam-marine:smart-alert-rules:v1",
  "azzam-marine:cost-visibility-prefs:v1",
] as const;