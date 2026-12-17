/**
 * Audit log taxonomy (Annex 01 §34 سجل العمليات).
 *
 * Classifies the frontend activity stream into annex modules, action kinds,
 * sensitivity levels and the §34 list of sensitive operations. Pure — no
 * browser access — so selectors and tests share it.
 */

import {
  approvalRequestDetailsHref,
  approvalRuleDetailsHref,
  bankAccountDetailsHref,
  cashboxDetailsHref,
  expenseDetailsHref,
  purchaseReturnDetailsHref,
  settlementDiscountDetailsHref,
  treasuryVoucherDetailsHref,
  chequeDetailsHref,
  treasuryTransferDetailsHref,
  stockPermitDetailsHref,
  salespersonDetailsHref,
  netWorthSnapshotHref,
  customerDetailsHref,
  fiscalYearDetailsHref,
  goodsReceiptsHref,
  importCostDetailsHref,
  importShipmentDetailsHref,
  marineEngineDetailsHref,
  partnerDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
  quotationsHref,
  receiptPaymentDetailsHref,
  salesInvoiceDetailsHref,
  salesReturnsHref,
  settingsUserDetailsHref,
  sparePartDetailsHref,
  stocktakingDetailsHref,
  stockTransferDetailsHref,
  supplierDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";

/* ─────────────────────────── Modules ─────────────────────────── */

export const AUDIT_MODULES = [
  "catalog",
  "inventory",
  "purchasing",
  "sales",
  "pricing",
  "finance",
  "governance",
  "system",
] as const;
export type AuditModule = (typeof AUDIT_MODULES)[number];

const MODULE_BY_ENTITY: Record<string, AuditModule> = {
  item: "catalog",
  spare_part: "catalog",
  marine_engine: "catalog",
  brand: "catalog",
  product: "catalog",
  "engine-compatibility": "catalog",
  engine_compatibility: "catalog",
  "cross-reference": "catalog",
  cross_reference: "catalog",
  warehouse: "inventory",
  stock: "inventory",
  "stock-movement": "inventory",
  "stock-transfer": "inventory",
  "stock-adjustment": "inventory",
  stocktaking: "inventory",
  "goods-receipt": "inventory",
  goods_receipt: "inventory",
  supplier: "purchasing",
  item_supplier_link: "purchasing",
  purchase_order: "purchasing",
  "purchase-order": "purchasing",
  "purchase-invoice": "purchasing",
  "purchase-return": "purchasing",
  purchase_invoice: "purchasing",
  "import-shipment": "purchasing",
  import_shipment: "purchasing",
  "import-cost": "purchasing",
  import_cost: "purchasing",
  container: "purchasing",
  customer: "sales",
  quotation: "sales",
  "sales-invoice": "sales",
  sales_invoice: "sales",
  "sales-return": "sales",
  sales_return: "sales",
  "exchange-rate": "pricing",
  exchange_rate: "pricing",
  price_list: "pricing",
  bulk_price_update: "pricing",
  auto_reprice_rule: "pricing",
  "receipt-payment": "finance",
  "supplier-payment": "finance",
  cashbox: "finance",
  expense: "finance",
  "expense-type": "finance",
  "settlement-discount": "finance",
  "treasury-voucher": "finance",
  cheque: "finance",
  "treasury-transfer": "finance",
  "stock-permit": "inventory",
  salesperson: "sales",
  "job-title": "sales",
  "net-worth-snapshot": "finance",
  "bank-account": "finance",
  fiscal_year: "finance",
  fiscal_close: "finance",
  partner: "finance",
  partner_ownership: "finance",
  partner_contribution: "finance",
  partner_withdrawal: "finance",
  partner_distribution: "finance",
  user: "governance",
  approval_rule: "governance",
  approval_request: "governance",
  cost_visibility: "governance",
  audit_review: "governance",
  company_settings: "system",
  document_numbering: "system",
  hardware_settings: "system",
  browser_backup: "system",
  demo_data: "system",
};

export function auditModuleOf(entityType: string): AuditModule {
  const key = entityType.trim().toLowerCase();
  if (MODULE_BY_ENTITY[key]) return MODULE_BY_ENTITY[key];
  if (key.startsWith("supplier")) return "purchasing";
  if (key.startsWith("stock")) return "inventory";
  if (key.startsWith("partner") || key.startsWith("fiscal")) return "finance";
  return "system";
}

/* ─────────────────────────── Actions ─────────────────────────── */

export const AUDIT_ACTION_KINDS = ["create", "update", "delete", "status", "financial", "stock", "pricing", "other"] as const;
export type AuditActionKind = (typeof AUDIT_ACTION_KINDS)[number];

/** Strip a module prefix such as `supplier.update` → `update`. */
export function baseAction(action: string): string {
  const a = action.trim().toLowerCase();
  const dot = a.lastIndexOf(".");
  return dot >= 0 ? a.slice(dot + 1) : a;
}

export function auditActionKind(action: string, entityType = ""): AuditActionKind {
  const a = baseAction(action);
  const full = action.trim().toLowerCase();
  if (full.includes("document.remove")) return "delete";
  if (["create", "upload", "link", "attach", "convert", "import", "gr-draft", "add-reference", "add-alternative"].includes(a)) return "create";
  if (["update", "replace", "edit", "catalog-cost"].includes(a)) return "update";
  if (["delete", "remove", "remove-reference", "remove-alternative", "deactivate", "disable", "void", "cancel"].includes(a)) return "delete";
  if (["post", "allocate", "close", "reopen", "return"].includes(a) && auditModuleOf(entityType) === "finance") return "financial";
  if (["receive", "transfer", "stock-post", "adjust", "issue", "receipt"].includes(a)) return "stock";
  if (["price", "apply"].includes(a)) return "pricing";
  if (
    ["status", "activate", "submit", "send", "accept", "reject", "verify", "expire", "post", "close", "reopen", "return", "approved", "approve", "rejected", "returned", "resubmitted", "cancelled"].includes(a)
  ) {
    return "status";
  }
  return "other";
}

/* ─────────────────────────── Annex §34 operations ─────────────────────────── */

/** The sensitive-operation list of Annex 01 §34, in annex order. */
export const ANNEX_OPERATIONS = [
  "record_create",
  "record_update",
  "record_delete",
  "item_change",
  "item_price",
  "fx_change",
  "reprice",
  "bulk_price",
  "stock_issue",
  "stock_receipt",
  "stock_transfer",
  "stock_adjust",
  "invoice_create",
  "invoice_update",
  "invoice_cancel",
  "payment",
  "customer_change",
  "supplier_change",
  "permissions_change",
  "settings_change",
] as const;
export type AnnexOperation = (typeof ANNEX_OPERATIONS)[number];

export interface AuditClassifiable {
  entityType: string;
  action: string;
  summaryEn?: string;
}

const INVOICE_ENTITIES = new Set(["sales-invoice", "sales_invoice", "purchase-invoice", "purchase_invoice"]);
const CATALOG_ENTITIES = new Set(["item", "spare_part", "marine_engine", "brand", "product"]);
const SETTINGS_ENTITIES = new Set(["company_settings", "document_numbering", "hardware_settings", "browser_backup", "demo_data"]);
const PERMISSION_ENTITIES = new Set(["user", "approval_rule", "cost_visibility"]);

/** Every §34 operation an activity row evidences (may be several, may be none). */
export function annexOperationsOf(e: AuditClassifiable): AnnexOperation[] {
  const type = e.entityType.trim().toLowerCase();
  const a = baseAction(e.action);
  const kind = auditActionKind(e.action, type);
  const summary = (e.summaryEn ?? "").toLowerCase();
  const ops = new Set<AnnexOperation>();

  if (kind === "create") ops.add("record_create");
  if (kind === "update" || kind === "status") ops.add("record_update");
  if (kind === "delete") ops.add("record_delete");

  if (CATALOG_ENTITIES.has(type) && (kind === "create" || kind === "update")) ops.add("item_change");
  if (a === "price" || a === "catalog-cost" || type === "price_list") ops.add("item_price");
  if (type === "exchange-rate" || type === "exchange_rate") ops.add("fx_change");
  if (type === "auto_reprice_rule" || summary.includes("repric")) ops.add("reprice");
  if (type === "bulk_price_update") ops.add("bulk_price");

  if (type === "goods-receipt" || type === "goods_receipt" || a === "receive" || a === "receipt" || (type === "stock" && summary.includes("receipt"))) {
    ops.add("stock_receipt");
  }
  if (a === "issue" || (type === "stock" && summary.includes("issue")) || (type.includes("sales-invoice") && a === "stock-post")) {
    ops.add("stock_issue");
  }
  if (type === "stock-transfer" || a === "transfer") ops.add("stock_transfer");
  if (type === "stock-adjustment" || type === "stocktaking" || a === "adjust" || (type === "stock" && summary.includes("adjust"))) ops.add("stock_adjust");

  if (INVOICE_ENTITIES.has(type)) {
    if (a === "create" || a === "convert") ops.add("invoice_create");
    else if (a === "cancel" || a === "void" || a === "delete") ops.add("invoice_cancel");
    else if (a !== "pdf" && a !== "export") ops.add("invoice_update");
  }
  if (type === "receipt-payment" || type === "supplier-payment" || (INVOICE_ENTITIES.has(type) && summary.includes("payment"))) {
    ops.add("payment");
  }
  if (type === "customer") ops.add("customer_change");
  if (type === "supplier" || type.startsWith("supplier")) ops.add("supplier_change");
  if (PERMISSION_ENTITIES.has(type)) ops.add("permissions_change");
  if (SETTINGS_ENTITIES.has(type)) ops.add("settings_change");

  return ANNEX_OPERATIONS.filter((op) => ops.has(op));
}

/* ─────────────────────────── Sensitivity ─────────────────────────── */

export type AuditSensitivity = "high" | "medium" | "low";
export const AUDIT_SENSITIVITIES: readonly AuditSensitivity[] = ["high", "medium", "low"];

const HIGH_OPS = new Set<AnnexOperation>([
  "record_delete",
  "item_price",
  "fx_change",
  "reprice",
  "bulk_price",
  "stock_adjust",
  "invoice_cancel",
  "permissions_change",
  "settings_change",
]);
const MEDIUM_OPS = new Set<AnnexOperation>([
  "record_update",
  "stock_issue",
  "stock_receipt",
  "stock_transfer",
  "invoice_create",
  "invoice_update",
  "payment",
  "customer_change",
  "supplier_change",
]);

export function auditSensitivity(e: AuditClassifiable): AuditSensitivity {
  const ops = annexOperationsOf(e);
  if (ops.some((op) => HIGH_OPS.has(op))) return "high";
  const a = baseAction(e.action);
  if (["reject", "rejected", "reopen", "close"].includes(a)) return "high";
  if (ops.some((op) => MEDIUM_OPS.has(op))) return "medium";
  if (auditModuleOf(e.entityType) === "finance" && a !== "pdf" && a !== "export") return "medium";
  return "low";
}

/* ─────────────────────────── Record links ─────────────────────────── */

export interface AuditHrefContext {
  /** Items are logged by id; the item page is keyed by item code. */
  itemCodeById?: (id: string) => string | undefined;
}

/** Deep link to the record an activity row touched (`null` when it has no page). */
export function auditRecordHref(entityType: string, entityId: string, ctx: AuditHrefContext = {}): string | null {
  const id = entityId.trim();
  const type = entityType.trim().toLowerCase();
  const fixed: Record<string, string> = {
    "exchange-rate": "/exchange-rates",
    exchange_rate: "/exchange-rates",
    bulk_price_update: "/bulk-price-updates",
    auto_reprice_rule: "/automatic-repricing",
    price_list: "/price-lists",
    item_supplier_link: "/supplier-purchase-prices",
    cost_visibility: "/settings/cost-visibility",
    company_settings: "/settings/company",
    document_numbering: "/settings/document-numbering",
    hardware_settings: "/settings/hardware",
    browser_backup: "/settings/backup",
    "engine-compatibility": "/marine-engines",
    engine_compatibility: "/marine-engines",
    stock: "/stock-movements",
    "stock-adjustment": "/stock-adjustments",
    brand: "/items",
  };
  if (fixed[type]) return fixed[type];
  if (type === "user") return id ? settingsUserDetailsHref(id) : "/settings/users";
  if (!id || id === "import" || id === "bulk") return null;
  switch (type) {
    case "item": {
      const code = ctx.itemCodeById?.(id);
      return code ? `/items/${encodeURIComponent(code)}` : null;
    }
    case "spare_part":
      return sparePartDetailsHref(id);
    case "marine_engine":
      return marineEngineDetailsHref(id);
    case "warehouse":
      return warehouseDetailsHref(id);
    case "stock-transfer":
      return stockTransferDetailsHref(id);
    case "stocktaking":
      return stocktakingDetailsHref(id);
    case "goods-receipt":
    case "goods_receipt":
      return goodsReceiptsHref({ highlight: id });
    case "supplier":
      return supplierDetailsHref(id);
    case "purchase_order":
    case "purchase-order":
      return purchaseOrderDetailsHref(id);
    case "purchase-invoice":
    case "purchase_invoice":
      return purchaseInvoiceDetailsHref(id);
    case "import-shipment":
    case "import_shipment":
      return importShipmentDetailsHref(id);
    case "import-cost":
    case "import_cost":
      return importCostDetailsHref(id);
    case "customer":
      return customerDetailsHref(id);
    case "quotation":
      return quotationsHref({ highlight: id });
    case "sales-invoice":
    case "sales_invoice":
      return salesInvoiceDetailsHref(id);
    case "sales-return":
    case "sales_return":
      return salesReturnsHref({ highlight: id });
    case "receipt-payment":
      return receiptPaymentDetailsHref(id);
    case "cashbox":
      return cashboxDetailsHref(id);
    case "expense":
      return expenseDetailsHref(id);
    case "purchase-return":
      return purchaseReturnDetailsHref(id);
    case "settlement-discount":
      return settlementDiscountDetailsHref(id);
    case "treasury-voucher":
      return treasuryVoucherDetailsHref(id);
    case "cheque":
      return chequeDetailsHref(id);
    case "treasury-transfer":
      return treasuryTransferDetailsHref(id);
    case "stock-permit":
      return stockPermitDetailsHref(id);
    case "salesperson":
      return salespersonDetailsHref(id);
    case "job-title":
      return "/salespeople";
    case "net-worth-snapshot":
      return netWorthSnapshotHref(id);
    case "bank-account":
      return bankAccountDetailsHref(id);
    case "fiscal_year":
    case "fiscal_close":
      return fiscalYearDetailsHref(id);
    case "partner":
      return partnerDetailsHref(id);
    case "approval_rule":
      return approvalRuleDetailsHref(id);
    case "approval_request":
      return approvalRequestDetailsHref(id);
    case "audit_review":
      return `/audit-log/${encodeURIComponent(id)}`;
    default:
      return null;
  }
}
