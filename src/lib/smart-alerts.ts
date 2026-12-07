/**
 * TA2-SAN-* Smart Alerts — live operational alerts (frontend-local).
 * No push email/SMS/WhatsApp (TA2-SAN-02-07). Ack/dismiss persists; source data unchanged.
 *
 * Interim thresholds pending DEC-TA2-SAN-THR — documented below.
 */

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  apAgingBucket,
  listApAgingRows,
} from "@/lib/accounts-payable";
import { listArAgingRows } from "@/lib/customer-ar";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import { listImportShipments } from "@/lib/import-shipments-store";
import {
  importShipmentDetailsHref,
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  salesInvoicesHref,
} from "@/lib/record-routes";

const STORAGE_KEY = "azzam-marine:smart-alerts-state:v1";

/** Interim defaults — replace after client confirms DEC-TA2-SAN-THR. */
export const SMART_ALERT_INTERIM_THRESHOLDS = {
  /** Purchase invoices: flag when due within this many days (inclusive). */
  daysBeforeDue: 7,
  /**
   * Credit sales invoices: synthetic due = invoiceDate + this many days
   * (no due-date field on sales invoice yet).
   */
  salesCreditTermsDays: 30,
  /** AR overdue: bucket beyond not_due (uses invoiceDate aging). */
  arOverdueUsesInvoiceDate: true,
  /** Container ETA: warn when expected arrival is within N days or overdue. */
  containerEtaDaysBefore: 3,
  /** Low stock: uses item minStock from catalog (TA2-SAN-01-01). */
} as const;

export type SmartAlertType =
  | "low_stock"
  | "overdue_ar"
  | "due_invoice"
  | "container_arrival";

export type SmartAlertSeverity = "info" | "warning" | "critical";

export interface SmartAlert {
  /** Stable key for ack/dismiss, e.g. low_stock:item-uuid */
  key: string;
  type: SmartAlertType;
  severity: SmartAlertSeverity;
  entityType: string;
  entityId: string;
  href: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  /** ISO when alert was computed */
  generatedAt: string;
}

export type SmartAlertDisposition = "open" | "acknowledged" | "dismissed";

interface AlertStateRow {
  key: string;
  disposition: SmartAlertDisposition;
  at: string;
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00Z`).getTime();
  const b = new Date(`${toIso}T12:00:00Z`).getTime();
  return Math.floor((b - a) / 86_400_000);
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isStateRow(v: unknown): v is AlertStateRow {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<AlertStateRow>;
  return (
    typeof r.key === "string" &&
    (r.disposition === "open" ||
      r.disposition === "acknowledged" ||
      r.disposition === "dismissed") &&
    typeof r.at === "string"
  );
}

function normalizeState(raw: AlertStateRow): AlertStateRow {
  return {
    key: raw.key.trim(),
    disposition: raw.disposition,
    at: raw.at,
  };
}

let stateRows: AlertStateRow[] = [];
let stateHydrated = false;

function hydrateState() {
  if (stateHydrated) return;
  stateHydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isStateRow, normalizeState);
  if (stored) stateRows = [...stored];
}

function persistState(): void {
  saveJsonRecords(STORAGE_KEY, stateRows, normalizeState);
}

export function getAlertDisposition(key: string): SmartAlertDisposition {
  hydrateState();
  return (
    stateRows.find((r) => r.key === key)?.disposition ?? "open"
  );
}

export function acknowledgeSmartAlert(key: string): void {
  hydrateState();
  const at = nowIso();
  const idx = stateRows.findIndex((r) => r.key === key);
  if (idx >= 0) {
    stateRows[idx] = { key, disposition: "acknowledged", at };
  } else {
    stateRows.push({ key, disposition: "acknowledged", at });
  }
  persistState();
}

export function dismissSmartAlert(key: string): void {
  hydrateState();
  const at = nowIso();
  const idx = stateRows.findIndex((r) => r.key === key);
  if (idx >= 0) {
    stateRows[idx] = { key, disposition: "dismissed", at };
  } else {
    stateRows.push({ key, disposition: "dismissed", at });
  }
  persistState();
}

export function resetSmartAlertDisposition(key: string): void {
  hydrateState();
  stateRows = stateRows.filter((r) => r.key !== key);
  persistState();
}

/** Regenerate alerts from live stores (TA2-SAN-02-04). */
export function computeSmartAlerts(asOfDate = todayIsoDate()): SmartAlert[] {
  const generatedAt = nowIso();
  const alerts: SmartAlert[] = [];

  for (const row of listLowStockRows()) {
    const severity: SmartAlertSeverity =
      row.status === "out" ? "critical" : "warning";
    alerts.push({
      key: `low_stock:${row.itemId}`,
      type: "low_stock",
      severity,
      entityType: "item",
      entityId: row.itemId,
      href: itemDetailsHref(row.itemCode),
      titleEn: "Low stock",
      titleAr: "مخزون منخفض",
      bodyEn: `${row.partNumber}: ${row.current} on hand (min ${row.min}).`,
      bodyAr: `${row.partNumber}: ${row.current} في المخزون (الحد ${row.min}).`,
      generatedAt,
    });
  }

  for (const row of listArAgingRows(asOfDate)) {
    if (row.bucket === "not_due") continue;
    const severity: SmartAlertSeverity =
      row.bucket === "d90_plus" ? "critical" : "warning";
    alerts.push({
      key: `overdue_ar:${row.invoiceId}`,
      type: "overdue_ar",
      severity,
      entityType: "sales_invoice",
      entityId: row.invoiceId,
      href: salesInvoicesHref({ highlight: row.invoiceId }),
      titleEn: "Overdue customer balance",
      titleAr: "رصيد عميل متأخر",
      bodyEn: `${row.invoiceNumber} · ${row.customerNameEn} · ${row.outstandingAmount.toFixed(2)} ${row.currency} outstanding.`,
      bodyAr: `${row.invoiceNumber} · ${row.customerNameAr} · ${row.outstandingAmount.toFixed(2)} ${row.currency} متبقي.`,
      generatedAt,
    });
  }

  const dueWindowEnd = addDays(
    asOfDate,
    SMART_ALERT_INTERIM_THRESHOLDS.daysBeforeDue,
  );

  for (const row of listApAgingRows(asOfDate)) {
    if (row.outstandingAmount <= 0.009) continue;
    const bucket = apAgingBucket(row.dueDate, asOfDate);
    const overdue = bucket !== "not_due";
    const dueSoon = !overdue && row.dueDate <= dueWindowEnd;
    if (!overdue && !dueSoon) continue;
    alerts.push({
      key: `due_invoice:ap:${row.invoiceId}`,
      type: "due_invoice",
      severity: overdue ? "warning" : "info",
      entityType: "purchase_invoice",
      entityId: row.invoiceId,
      href: purchaseInvoiceDetailsHref(row.invoiceId),
      titleEn: overdue ? "Overdue supplier invoice" : "Supplier invoice due soon",
      titleAr: overdue ? "فاتورة مورد متأخرة" : "فاتورة مورد مستحقة قريبًا",
      bodyEn: `${row.invoiceNumber} · ${row.supplierNameEn} · due ${row.dueDate}.`,
      bodyAr: `${row.invoiceNumber} · ${row.supplierNameAr} · الاستحقاق ${row.dueDate}.`,
      generatedAt,
    });
  }

  for (const row of listArAgingRows(asOfDate)) {
    const syntheticDue = addDays(
      row.invoiceDate,
      SMART_ALERT_INTERIM_THRESHOLDS.salesCreditTermsDays,
    );
    const bucket = apAgingBucket(syntheticDue, asOfDate);
    const overdue = bucket !== "not_due";
    const dueSoon =
      !overdue && syntheticDue <= addDays(asOfDate, SMART_ALERT_INTERIM_THRESHOLDS.daysBeforeDue);
    if (!overdue && !dueSoon) continue;
    if (alerts.some((a) => a.key === `overdue_ar:${row.invoiceId}`)) continue;
    alerts.push({
      key: `due_invoice:ar:${row.invoiceId}`,
      type: "due_invoice",
      severity: overdue ? "warning" : "info",
      entityType: "sales_invoice",
      entityId: row.invoiceId,
      href: salesInvoicesHref({ highlight: row.invoiceId }),
      titleEn: overdue ? "Sales invoice past terms" : "Sales invoice due soon",
      titleAr: overdue ? "فاتورة بيع تجاوزت الشروط" : "فاتورة بيع مستحقة قريبًا",
      bodyEn: `${row.invoiceNumber} · terms due ${syntheticDue}.`,
      bodyAr: `${row.invoiceNumber} · استحقاق بالشروط ${syntheticDue}.`,
      generatedAt,
    });
  }

  for (const s of listImportShipments()) {
    if (s.status === "cancelled" || s.status === "closed") continue;
    const arrived =
      s.status === "arrived" || s.status === "cleared" || Boolean(s.actualArrivalDate);
    if (arrived && s.actualArrivalDate && s.actualArrivalDate >= asOfDate) {
      alerts.push({
        key: `container_arrival:${s.id}:actual`,
        type: "container_arrival",
        severity: "info",
        entityType: "import_shipment",
        entityId: s.id,
        href: importShipmentDetailsHref(s.id),
        titleEn: "Container arrived",
        titleAr: "وصول حاوية",
        bodyEn: `${s.number} · ${s.container.containerNumber || "—"} · ${s.status}.`,
        bodyAr: `${s.number} · ${s.container.containerNumber || "—"} · ${s.status}.`,
        generatedAt,
      });
      continue;
    }
    if (s.status !== "in_transit" && s.status !== "draft") continue;
    const eta = s.expectedArrivalDate;
    if (!eta) continue;
    const daysToEta = daysBetween(asOfDate, eta);
    if (daysToEta > SMART_ALERT_INTERIM_THRESHOLDS.containerEtaDaysBefore) continue;
    const overdueEta = daysToEta < 0;
    alerts.push({
      key: `container_arrival:${s.id}:eta`,
      type: "container_arrival",
      severity: overdueEta ? "warning" : "info",
      entityType: "import_shipment",
      entityId: s.id,
      href: importShipmentDetailsHref(s.id),
      titleEn: overdueEta ? "Container arrival overdue" : "Container arrival expected",
      titleAr: overdueEta ? "تأخر وصول الحاوية" : "وصول حاوية متوقع",
      bodyEn: `${s.number} · ETA ${eta}${overdueEta ? " (overdue)" : ""}.`,
      bodyAr: `${s.number} · الوصول المتوقع ${eta}${overdueEta ? " (متأخر)" : ""}.`,
      generatedAt,
    });
  }

  alerts.sort((a, b) => {
    const sev =
      { critical: 0, warning: 1, info: 2 }[a.severity] -
      { critical: 0, warning: 1, info: 2 }[b.severity];
    if (sev !== 0) return sev;
    return a.titleEn.localeCompare(b.titleEn);
  });

  return alerts;
}

export interface SmartAlertFeedRow extends SmartAlert {
  disposition: SmartAlertDisposition;
}

export function listSmartAlertFeed(options?: {
  includeAcknowledged?: boolean;
  includeDismissed?: boolean;
  asOfDate?: string;
}): SmartAlertFeedRow[] {
  hydrateState();
  const generated = computeSmartAlerts(options?.asOfDate);
  return generated
    .map((alert) => ({
      ...alert,
      disposition: getAlertDisposition(alert.key),
    }))
    .filter((row) => {
      if (row.disposition === "dismissed" && !options?.includeDismissed) {
        return false;
      }
      if (
        row.disposition === "acknowledged" &&
        !options?.includeAcknowledged
      ) {
        return false;
      }
      return true;
    });
}

export function listSmartAlertsForTopbar(limit = 8): SmartAlertFeedRow[] {
  return listSmartAlertFeed().slice(0, limit);
}

export function __resetSmartAlertsStateForTests(): void {
  stateRows = [];
  stateHydrated = true;
  try {
    getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}