/**
 * TA2-SAN-* Smart Alerts — rule + alert lifecycle types (frontend-local).
 */

export type SmartAlertType =
  | "low_stock"
  | "overdue_ar"
  | "due_invoice"
  | "container_arrival"
  /** TA3-CHQ-04 — open cheques due within N days. */
  | "cheque_due";

export type SmartAlertSeverity = "info" | "warning" | "critical";

/** `due_invoice` splits by ledger; every other type uses `all`. */
export type SmartAlertScope = "all" | "purchase" | "sales";

export type SmartAlertDisposition = "open" | "acknowledged" | "dismissed";

/** Display status — `resolved` = source condition no longer holds. */
export type SmartAlertStatus = SmartAlertDisposition | "resolved";

export type SmartAlertRuleStatus = "active" | "inactive";

export type SmartAlertStockMode = "below_min" | "out_only";

/** FE-only audience filter (TA2-SAN-02-06) — enforcement needs CR-AUTH-01. */
export type SmartAlertRoleId =
  | "owner"
  | "manager"
  | "finance_manager"
  | "accountant"
  | "purchasing"
  | "sales"
  | "warehouse";

export interface SmartAlertRuleRecord {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  type: SmartAlertType;
  scope: SmartAlertScope;
  /** due_invoice / cheque_due: days before due · container_arrival: days before ETA. */
  leadDays: number;
  /** overdue_ar: days past due before an alert is raised (≥ 1). */
  graceDays: number;
  /** Days overdue at which severity escalates to critical (null = never). */
  criticalDays: number | null;
  /** Sales credit terms: due = invoice date + terms (no due-date field yet). */
  creditTermsDays: number;
  /** Ignore balances below this amount (invoice currency). */
  minAmount: number;
  stockMode: SmartAlertStockMode;
  notifyOnArrival: boolean;
  /** Empty = everyone. */
  visibleRoles: SmartAlertRoleId[];
  status: SmartAlertRuleStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type SmartAlertRuleFormValues = Omit<
  SmartAlertRuleRecord,
  "id" | "createdAt" | "updatedAt"
>;

export interface SmartAlertFacts {
  entityRef: string;
  partyEn?: string;
  partyAr?: string;
  amount?: number;
  currency?: string;
  onHand?: number;
  minStock?: number;
  dueDate?: string;
  /** Negative = overdue by |n| days. */
  daysToDue?: number;
  eta?: string;
  arrivedAt?: string;
  containerNumber?: string;
  shipmentStatus?: string;
}

export interface SmartAlert {
  /** Stable key for ack/dismiss, e.g. low_stock:item-uuid */
  key: string;
  type: SmartAlertType;
  severity: SmartAlertSeverity;
  entityType: string;
  entityId: string;
  /** Deep-link to the source record (TA2-SAN-02-02 / AC-02). */
  href: string;
  /** Optional party record (customer / supplier). */
  partyHref?: string;
  ruleId: string | null;
  ruleCode: string | null;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  facts: SmartAlertFacts;
  /** ISO when alert was computed */
  generatedAt: string;
}

export type SmartAlertEventAction =
  | "detected"
  | "acknowledged"
  | "dismissed"
  | "reopened"
  | "resolved"
  | "recurred";

export interface SmartAlertEventActor {
  userId: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
}

export interface SmartAlertEvent {
  action: SmartAlertEventAction;
  /** Precise ISO datetime. */
  at: string;
  /** null = system (live recalculation). */
  actor: SmartAlertEventActor | null;
  note?: string;
}
