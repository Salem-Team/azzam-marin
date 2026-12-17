/**
 * TA2-SAN-* Smart Alerts — live operational alerts (frontend-local).
 *
 * - Generators read live stores (TA2-SAN-02-04) through the active rules in
 *   `alert-rules-store` (TA2-SAN-02-05). Interim defaults pending DEC-TA2-SAN-THR.
 * - Acknowledge / dismiss / reopen persist per alert key with a stamped user +
 *   ISO datetime; source transactions are never touched (TA2-SAN-02-03 / AC-03).
 * - First-detected time is kept per key so "created-at" stays stable across
 *   recalculations (TA2-SAN-02-02); cleared conditions become `resolved`.
 * - No push email/SMS/WhatsApp (TA2-SAN-02-07 → CR-MSG-01).
 */

import { useSyncExternalStore } from "react";

import { apAgingBucket, listApAgingRows } from "@/lib/accounts-payable";
import { currentActivityActor } from "@/lib/activity-actor";
import { activeAlertRule, listAlertRules, __resetAlertRulesForTests } from "@/lib/alert-rules-store";
import {
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { chequeDaysToDue, chequesDueWithin } from "@/lib/cheques-store";
import { listArAgingRows } from "@/lib/customer-ar";
import { getCustomerById } from "@/lib/customers-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import { logClientActivity } from "@/lib/log-client-activity";
import { getSupplierById } from "@/lib/suppliers-store";
import {
  chequeDetailsHref,
  customerDetailsHref,
  importShipmentDetailsHref,
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  salesInvoiceDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import type {
  SmartAlert,
  SmartAlertDisposition,
  SmartAlertEvent,
  SmartAlertEventAction,
  SmartAlertRuleRecord,
  SmartAlertSeverity,
  SmartAlertStatus,
} from "@/types/smart-alert";

export type {
  SmartAlert,
  SmartAlertDisposition,
  SmartAlertSeverity,
  SmartAlertStatus,
  SmartAlertType,
} from "@/types/smart-alert";

const STORAGE_KEY = "azzam-marine:smart-alerts-state:v1";
/** Resolved alerts kept for history (most recent first). */
const MAX_RESOLVED = 300;
const MAX_EVENTS = 40;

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

/* ─────────────────────────── helpers ─────────────────────────── */

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T12:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function money(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escalate(daysOverdue: number, rule: SmartAlertRuleRecord, base: SmartAlertSeverity): SmartAlertSeverity {
  if (rule.criticalDays != null && daysOverdue >= rule.criticalDays) return "critical";
  return base;
}

const SEVERITY_RANK: Record<SmartAlertSeverity, number> = { critical: 0, warning: 1, info: 2 };

/* ─────────────────────────── generators ─────────────────────────── */

/**
 * Regenerate alerts from live stores (TA2-SAN-02-04) under the active rules.
 * Pure — writes nothing. Pass `rulesOverride` to preview a draft rule set.
 */
export function computeSmartAlerts(
  asOfDate = todayIsoDate(),
  rulesOverride?: readonly SmartAlertRuleRecord[],
): SmartAlert[] {
  const source = rulesOverride ?? listAlertRules();
  const generatedAt = nowIso();
  const alerts: SmartAlert[] = [];

  const stockRule = activeAlertRule("low_stock", "all", source);
  if (stockRule) {
    for (const row of listLowStockRows()) {
      const out = row.status === "out" || row.current <= 0;
      if (stockRule.stockMode === "out_only" && !out) continue;
      alerts.push({
        key: `low_stock:${row.itemId}`,
        type: "low_stock",
        severity: out ? "critical" : "warning",
        entityType: "item",
        entityId: row.itemId,
        href: itemDetailsHref(row.itemCode),
        ruleId: stockRule.id,
        ruleCode: stockRule.code,
        titleEn: out ? "Out of stock" : "Low stock",
        titleAr: out ? "نفاد المخزون" : "مخزون منخفض",
        bodyEn: `${row.partNumber}: ${row.current} on hand (min ${row.min}).`,
        bodyAr: `${row.partNumber}: ${row.current} في المخزون (الحد ${row.min}).`,
        facts: {
          entityRef: row.partNumber || row.itemCode,
          partyEn: row.nameEn,
          partyAr: row.nameAr,
          onHand: row.current,
          minStock: row.min,
        },
        generatedAt,
      });
    }
  }

  const arRule = activeAlertRule("overdue_ar", "all", source);
  const arRows = arRule || activeAlertRule("due_invoice", "sales", source) ? listArAgingRows(asOfDate) : [];
  if (arRule) {
    for (const row of arRows) {
      if (row.outstandingAmount <= 0.009 || row.outstandingAmount < arRule.minAmount) continue;
      const due = addDays(row.invoiceDate, arRule.creditTermsDays);
      const daysOverdue = daysBetween(due, asOfDate);
      if (daysOverdue < arRule.graceDays) continue;
      alerts.push({
        key: `overdue_ar:${row.invoiceId}`,
        type: "overdue_ar",
        severity: escalate(daysOverdue, arRule, "warning"),
        entityType: "sales_invoice",
        entityId: row.invoiceId,
        href: salesInvoiceDetailsHref(row.invoiceId),
        partyHref: row.customerId ? customerDetailsHref(row.customerId) : undefined,
        ruleId: arRule.id,
        ruleCode: arRule.code,
        titleEn: "Overdue customer balance",
        titleAr: "رصيد عميل متأخر",
        bodyEn: `${row.invoiceNumber} · ${row.customerNameEn} · ${money(row.outstandingAmount)} ${row.currency} outstanding · ${daysOverdue} days overdue.`,
        bodyAr: `${row.invoiceNumber} · ${row.customerNameAr} · ${money(row.outstandingAmount)} ${row.currency} متبقي · متأخر ${daysOverdue} يوم.`,
        facts: {
          entityRef: row.invoiceNumber,
          partyEn: row.customerNameEn,
          partyAr: row.customerNameAr,
          amount: row.outstandingAmount,
          currency: row.currency,
          dueDate: due,
          daysToDue: -daysOverdue,
        },
        generatedAt,
      });
    }
  }

  const apRule = activeAlertRule("due_invoice", "purchase", source);
  if (apRule) {
    const windowEnd = addDays(asOfDate, apRule.leadDays);
    for (const row of listApAgingRows(asOfDate)) {
      if (row.outstandingAmount <= 0.009 || row.outstandingAmount < apRule.minAmount) continue;
      const overdue = apAgingBucket(row.dueDate, asOfDate) !== "not_due";
      const dueSoon = !overdue && row.dueDate <= windowEnd;
      if (!overdue && !dueSoon) continue;
      const daysToDue = daysBetween(asOfDate, row.dueDate);
      alerts.push({
        key: `due_invoice:ap:${row.invoiceId}`,
        type: "due_invoice",
        severity: overdue ? escalate(-daysToDue, apRule, "warning") : "info",
        entityType: "purchase_invoice",
        entityId: row.invoiceId,
        href: purchaseInvoiceDetailsHref(row.invoiceId),
        partyHref: row.supplierId ? supplierDetailsHref(row.supplierId) : undefined,
        ruleId: apRule.id,
        ruleCode: apRule.code,
        titleEn: overdue ? "Overdue supplier invoice" : "Supplier invoice due soon",
        titleAr: overdue ? "فاتورة مورد متأخرة" : "فاتورة مورد مستحقة قريبًا",
        bodyEn: `${row.invoiceNumber} · ${row.supplierNameEn} · ${money(row.outstandingAmount)} ${row.currency} · due ${row.dueDate}.`,
        bodyAr: `${row.invoiceNumber} · ${row.supplierNameAr} · ${money(row.outstandingAmount)} ${row.currency} · الاستحقاق ${row.dueDate}.`,
        facts: {
          entityRef: row.invoiceNumber,
          partyEn: row.supplierNameEn,
          partyAr: row.supplierNameAr,
          amount: row.outstandingAmount,
          currency: row.currency,
          dueDate: row.dueDate,
          daysToDue,
        },
        generatedAt,
      });
    }
  }

  const salesDueRule = activeAlertRule("due_invoice", "sales", source);
  if (salesDueRule) {
    const windowEnd = addDays(asOfDate, salesDueRule.leadDays);
    for (const row of arRows) {
      if (row.outstandingAmount <= 0.009 || row.outstandingAmount < salesDueRule.minAmount) continue;
      if (alerts.some((a) => a.key === `overdue_ar:${row.invoiceId}`)) continue;
      const due = addDays(row.invoiceDate, salesDueRule.creditTermsDays);
      const overdue = apAgingBucket(due, asOfDate) !== "not_due";
      const dueSoon = !overdue && due <= windowEnd;
      if (!overdue && !dueSoon) continue;
      const daysToDue = daysBetween(asOfDate, due);
      alerts.push({
        key: `due_invoice:ar:${row.invoiceId}`,
        type: "due_invoice",
        severity: overdue ? escalate(-daysToDue, salesDueRule, "warning") : "info",
        entityType: "sales_invoice",
        entityId: row.invoiceId,
        href: salesInvoiceDetailsHref(row.invoiceId),
        partyHref: row.customerId ? customerDetailsHref(row.customerId) : undefined,
        ruleId: salesDueRule.id,
        ruleCode: salesDueRule.code,
        titleEn: overdue ? "Sales invoice past terms" : "Sales invoice due soon",
        titleAr: overdue ? "فاتورة بيع تجاوزت الشروط" : "فاتورة بيع مستحقة قريبًا",
        bodyEn: `${row.invoiceNumber} · ${row.customerNameEn} · terms due ${due}.`,
        bodyAr: `${row.invoiceNumber} · ${row.customerNameAr} · استحقاق بالشروط ${due}.`,
        facts: {
          entityRef: row.invoiceNumber,
          partyEn: row.customerNameEn,
          partyAr: row.customerNameAr,
          amount: row.outstandingAmount,
          currency: row.currency,
          dueDate: due,
          daysToDue,
        },
        generatedAt,
      });
    }
  }

  const ctrRule = activeAlertRule("container_arrival", "all", source);
  if (ctrRule) {
    for (const s of listImportShipments()) {
      if (s.status === "cancelled" || s.status === "closed") continue;
      const containerNumber = s.container?.containerNumber || "";
      const arrived = s.status === "arrived" || s.status === "cleared" || Boolean(s.actualArrivalDate);
      const base = {
        type: "container_arrival" as const,
        entityType: "import_shipment",
        entityId: s.id,
        href: importShipmentDetailsHref(s.id),
        ruleId: ctrRule.id,
        ruleCode: ctrRule.code,
        generatedAt,
      };
      if (arrived) {
        if (!ctrRule.notifyOnArrival || !s.actualArrivalDate || s.actualArrivalDate < asOfDate) continue;
        alerts.push({
          ...base,
          key: `container_arrival:${s.id}:actual`,
          severity: "info",
          titleEn: "Container arrived",
          titleAr: "وصول حاوية",
          bodyEn: `${s.number} · ${containerNumber || "—"} · ${s.status}.`,
          bodyAr: `${s.number} · ${containerNumber || "—"} · ${s.status}.`,
          facts: {
            entityRef: s.number,
            containerNumber,
            shipmentStatus: s.status,
            eta: s.expectedArrivalDate || undefined,
            arrivedAt: s.actualArrivalDate,
          },
        });
        continue;
      }
      if (s.status !== "in_transit" && s.status !== "draft") continue;
      const eta = s.expectedArrivalDate;
      if (!eta) continue;
      const daysToEta = daysBetween(asOfDate, eta);
      if (daysToEta > ctrRule.leadDays) continue;
      const overdueEta = daysToEta < 0;
      alerts.push({
        ...base,
        key: `container_arrival:${s.id}:eta`,
        severity: overdueEta ? escalate(-daysToEta, ctrRule, "warning") : "info",
        titleEn: overdueEta ? "Container arrival overdue" : "Container arrival expected",
        titleAr: overdueEta ? "تأخر وصول الحاوية" : "وصول حاوية متوقع",
        bodyEn: `${s.number} · ETA ${eta}${overdueEta ? " (overdue)" : ""}.`,
        bodyAr: `${s.number} · الوصول المتوقع ${eta}${overdueEta ? " (متأخر)" : ""}.`,
        facts: {
          entityRef: s.number,
          containerNumber,
          shipmentStatus: s.status,
          eta,
          daysToDue: daysToEta,
        },
      });
    }
  }

  // TA3-CHQ-04 — open cheques due within the lead window (past due escalates).
  const chqRule = activeAlertRule("cheque_due", "all", source);
  if (chqRule) {
    for (const c of chequesDueWithin(chqRule.leadDays, asOfDate)) {
      if (chqRule.minAmount > 0 && c.amount < chqRule.minAmount) continue;
      const daysToDue = chequeDaysToDue(c, asOfDate);
      const overdue = daysToDue < 0;
      const received = c.direction === "received";
      const party = received ? getCustomerById(c.partyId) : getSupplierById(c.partyId);
      alerts.push({
        key: `cheque_due:${c.id}`,
        type: "cheque_due",
        severity: overdue ? escalate(-daysToDue, chqRule, "warning") : "info",
        entityType: "cheque",
        entityId: c.id,
        href: chequeDetailsHref(c.id),
        partyHref: received ? customerDetailsHref(c.partyId) : supplierDetailsHref(c.partyId),
        ruleId: chqRule.id,
        ruleCode: chqRule.code,
        titleEn: received
          ? overdue ? "Received cheque past due" : "Received cheque due soon"
          : overdue ? "Issued cheque past due" : "Issued cheque due soon",
        titleAr: received
          ? overdue ? "شيك مستلم تجاوز الاستحقاق" : "شيك مستلم يستحق قريبًا"
          : overdue ? "شيك صادر تجاوز الاستحقاق" : "شيك صادر يستحق قريبًا",
        bodyEn: `${c.chequeNumber} (${c.number}) · ${party?.nameEn ?? c.partyId} · ${c.currency} ${money(c.amount)} · due ${c.dueDate}.`,
        bodyAr: `${c.chequeNumber} (${c.number}) · ${party?.nameAr ?? c.partyId} · ${c.currency} ${money(c.amount)} · استحقاق ${c.dueDate}.`,
        facts: {
          entityRef: c.number,
          partyEn: party?.nameEn,
          partyAr: party?.nameAr,
          amount: c.amount,
          currency: c.currency,
          dueDate: c.dueDate,
          daysToDue,
        },
        generatedAt,
      });
    }
  }

  alerts.sort((a, b) => {
    const sev = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (sev !== 0) return sev;
    return a.titleEn.localeCompare(b.titleEn) || a.key.localeCompare(b.key);
  });

  return alerts;
}

/* ─────────────────────────── lifecycle state ─────────────────────────── */

interface AlertStateRow {
  key: string;
  disposition: SmartAlertDisposition;
  /** When the disposition last changed. */
  at: string;
  firstSeenAt?: string;
  lastSeenAt?: string;
  resolvedAt?: string | null;
  /** Last generated alert — renders history after the condition clears. */
  snapshot?: SmartAlert;
  history?: SmartAlertEvent[];
}

function isStateRow(v: unknown): v is AlertStateRow {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<AlertStateRow>;
  return (
    typeof r.key === "string" &&
    (r.disposition === "open" || r.disposition === "acknowledged" || r.disposition === "dismissed") &&
    typeof r.at === "string"
  );
}

function normalizeState(raw: AlertStateRow): AlertStateRow {
  return {
    key: raw.key.trim(),
    disposition: raw.disposition,
    at: raw.at,
    firstSeenAt: raw.firstSeenAt ?? raw.at,
    lastSeenAt: raw.lastSeenAt ?? raw.at,
    resolvedAt: raw.resolvedAt ?? null,
    snapshot: raw.snapshot && typeof raw.snapshot === "object" ? { ...raw.snapshot, facts: raw.snapshot.facts ?? { entityRef: raw.snapshot.entityId } } : undefined,
    history: Array.isArray(raw.history) ? raw.history.slice(-MAX_EVENTS) : [],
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
  const resolved = stateRows
    .filter((r) => r.resolvedAt)
    .sort((a, b) => (b.resolvedAt ?? "").localeCompare(a.resolvedAt ?? ""));
  if (resolved.length > MAX_RESOLVED) {
    const drop = new Set(resolved.slice(MAX_RESOLVED).map((r) => r.key));
    stateRows = stateRows.filter((r) => !drop.has(r.key));
  }
  saveJsonRecords(STORAGE_KEY, stateRows, normalizeState);
}

function stateFor(key: string) {
  hydrateState();
  return stateRows.find((r) => r.key === key);
}

function actorStamp() {
  const a = currentActivityActor();
  return { userId: a.userId, nameEn: a.nameEn, nameAr: a.nameAr, roleEn: a.roleEn, roleAr: a.roleAr };
}

function pushEvent(row: AlertStateRow, action: SmartAlertEventAction, at: string, user: boolean, note?: string) {
  const event: SmartAlertEvent = { action, at, actor: user ? actorStamp() : null };
  if (note?.trim()) event.note = note.trim();
  row.history = [...(row.history ?? []), event].slice(-MAX_EVENTS);
}

export function getAlertDisposition(key: string): SmartAlertDisposition {
  return stateFor(key)?.disposition ?? "open";
}

const ACTION_LOG: Record<"acknowledged" | "dismissed" | "reopened", { en: string; ar: string }> = {
  acknowledged: { en: "Acknowledged alert", ar: "تأكيد الاطلاع على تنبيه" },
  dismissed: { en: "Dismissed alert", ar: "تجاهل تنبيه" },
  reopened: { en: "Reopened alert", ar: "إعادة فتح تنبيه" },
};

function setDisposition(
  key: string,
  disposition: SmartAlertDisposition,
  action: "acknowledged" | "dismissed" | "reopened",
  note?: string,
) {
  hydrateState();
  const at = nowIso();
  let row = stateRows.find((r) => r.key === key);
  if (!row) {
    const live = computeSmartAlerts().find((a) => a.key === key);
    row = { key, disposition: "open", at, firstSeenAt: at, lastSeenAt: at, resolvedAt: null, snapshot: live, history: [] };
    if (live) pushEvent(row, "detected", at, false);
    stateRows.push(row);
  }
  row.disposition = disposition;
  row.at = at;
  pushEvent(row, action, at, true, note);
  persistState();
  logClientActivity({
    entityType: "smart_alert",
    entityId: key,
    action: action === "reopened" ? "reopen" : action === "acknowledged" ? "acknowledge" : "dismiss",
    summaryEn: `${ACTION_LOG[action].en} ${row.snapshot?.facts.entityRef ?? key}${note?.trim() ? ` — ${note.trim()}` : ""}`,
    summaryAr: `${ACTION_LOG[action].ar} ${row.snapshot?.facts.entityRef ?? key}${note?.trim() ? ` — ${note.trim()}` : ""}`,
    createdAt: at,
  });
  rebuildSnapshot();
}

export function acknowledgeSmartAlert(key: string, note?: string): void {
  setDisposition(key, "acknowledged", "acknowledged", note);
}

export function dismissSmartAlert(key: string, reason?: string): void {
  setDisposition(key, "dismissed", "dismissed", reason);
}

/** Back to open (keeps history). */
export function reopenSmartAlert(key: string, note?: string): void {
  setDisposition(key, "open", "reopened", note);
}

export function resetSmartAlertDisposition(key: string): void {
  hydrateState();
  stateRows = stateRows.filter((r) => r.key !== key);
  persistState();
  rebuildSnapshot();
}

/* ─────────────────────────── feed ─────────────────────────── */

export interface SmartAlertFeedRow extends SmartAlert {
  disposition: SmartAlertDisposition;
  /** Display status — `resolved` once the source condition clears. */
  status: SmartAlertStatus;
  /** Stable created-at: first time this condition was detected. */
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
  dispositionAt: string | null;
  history: SmartAlertEvent[];
}

function toFeedRow(alert: SmartAlert, row: AlertStateRow | undefined, live: boolean): SmartAlertFeedRow {
  const disposition = row?.disposition ?? "open";
  return {
    ...alert,
    disposition,
    status: live ? disposition : "resolved",
    firstSeenAt: row?.firstSeenAt ?? alert.generatedAt,
    lastSeenAt: live ? alert.generatedAt : (row?.lastSeenAt ?? alert.generatedAt),
    resolvedAt: live ? null : (row?.resolvedAt ?? null),
    dispositionAt: row && (row.history ?? []).some((e) => e.actor) ? row.at : null,
    history: row?.history ?? [],
  };
}

export function listSmartAlertFeed(options?: {
  includeAcknowledged?: boolean;
  includeDismissed?: boolean;
  asOfDate?: string;
}): SmartAlertFeedRow[] {
  hydrateState();
  return computeSmartAlerts(options?.asOfDate)
    .map((alert) => toFeedRow(alert, stateRows.find((r) => r.key === alert.key), true))
    .filter((row) => {
      if (row.disposition === "dismissed" && !options?.includeDismissed) return false;
      if (row.disposition === "acknowledged" && !options?.includeAcknowledged) return false;
      return true;
    });
}

export function listSmartAlertsForTopbar(limit = 8): SmartAlertFeedRow[] {
  return listSmartAlertFeed().slice(0, limit);
}

/* ─────────────────────────── reactive store ─────────────────────────── */

export interface SmartAlertsSnapshot {
  /** Live + resolved alerts (resolved last). */
  rows: SmartAlertFeedRow[];
  refreshedAt: string | null;
  asOfDate: string;
}

const EMPTY_SNAPSHOT: SmartAlertsSnapshot = { rows: [], refreshedAt: null, asOfDate: "" };
let snapshot: SmartAlertsSnapshot = EMPTY_SNAPSHOT;
let lastLive: SmartAlert[] = [];
const listeners = new Set<() => void>();
let firstRefreshScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function rebuildSnapshot() {
  if (!snapshot.refreshedAt) return;
  const liveKeys = new Set(lastLive.map((a) => a.key));
  const live = lastLive.map((a) => toFeedRow(a, stateRows.find((r) => r.key === a.key), true));
  const resolved = stateRows
    .filter((r) => !liveKeys.has(r.key) && r.resolvedAt && r.snapshot)
    .sort((a, b) => (b.resolvedAt ?? "").localeCompare(a.resolvedAt ?? ""))
    .map((r) => toFeedRow(r.snapshot!, r, false));
  snapshot = { ...snapshot, rows: [...live, ...resolved] };
  emit();
}

/**
 * Recalculate from live data, record first-detected / resolved / recurred
 * transitions (system events), persist, and publish a new snapshot.
 */
export function refreshSmartAlerts(asOfDate = todayIsoDate()): SmartAlertsSnapshot {
  hydrateState();
  const at = nowIso();
  const live = computeSmartAlerts(asOfDate);
  const liveKeys = new Set(live.map((a) => a.key));
  let changed = false;

  for (const alert of live) {
    let row = stateRows.find((r) => r.key === alert.key);
    if (!row) {
      row = { key: alert.key, disposition: "open", at, firstSeenAt: at, lastSeenAt: at, resolvedAt: null, history: [] };
      pushEvent(row, "detected", at, false);
      stateRows.push(row);
    } else if (row.resolvedAt) {
      // New occurrence of a cleared condition — starts open again.
      row.resolvedAt = null;
      row.disposition = "open";
      row.at = at;
      row.firstSeenAt = at;
      pushEvent(row, "recurred", at, false);
    }
    row.lastSeenAt = at;
    row.snapshot = alert;
    changed = true;
  }

  for (const row of stateRows) {
    if (liveKeys.has(row.key) || row.resolvedAt || !row.snapshot) continue;
    row.resolvedAt = at;
    pushEvent(row, "resolved", at, false);
    changed = true;
  }

  if (changed) persistState();
  lastLive = live;
  snapshot = { rows: [], refreshedAt: at, asOfDate };
  rebuildSnapshot();
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!firstRefreshScheduled && getBrowserLocalStorage()) {
    firstRefreshScheduled = true;
    queueMicrotask(() => refreshSmartAlerts());
  }
  return () => listeners.delete(listener);
}

export function useSmartAlertsSnapshot(): SmartAlertsSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => EMPTY_SNAPSHOT);
}

export function findSmartAlert(rows: readonly SmartAlertFeedRow[], key: string) {
  return rows.find((r) => r.key === key);
}

export function __resetSmartAlertsStateForTests(): void {
  stateRows = [];
  stateHydrated = true;
  snapshot = EMPTY_SNAPSHOT;
  lastLive = [];
  __resetAlertRulesForTests();
  try {
    getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
