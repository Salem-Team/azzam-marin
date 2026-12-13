/**
 * TA2-SAN-02-05 — configurable Smart Alert rules (frontend-local).
 *
 * Seeded with the interim thresholds pending DEC-TA2-SAN-THR. One active rule
 * per (type, scope) so a condition never raises two alerts. Role visibility
 * (TA2-SAN-02-06) is an FE filter only — enforcement needs CR-AUTH-01.
 */

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
  retirePrefixedId,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  SmartAlertRoleId,
  SmartAlertRuleFormValues,
  SmartAlertRuleRecord,
  SmartAlertScope,
  SmartAlertType,
} from "@/types/smart-alert";
import { registerStorageReloader } from "@/lib/storage-transaction";

export const ALERT_RULES_STORAGE_KEY = "azzam-marine:smart-alert-rules:v1";

export const SMART_ALERT_TYPES: readonly SmartAlertType[] = [
  "low_stock",
  "overdue_ar",
  "due_invoice",
  "container_arrival",
  "cheque_due",
];

export const SMART_ALERT_ROLES: readonly { id: SmartAlertRoleId; en: string; ar: string }[] = [
  { id: "owner", en: "Owner", ar: "المالك" },
  { id: "manager", en: "Manager", ar: "مدير" },
  { id: "finance_manager", en: "Finance manager", ar: "المدير المالي" },
  { id: "accountant", en: "Accountant", ar: "محاسب" },
  { id: "purchasing", en: "Purchasing", ar: "المشتريات" },
  { id: "sales", en: "Sales", ar: "المبيعات" },
  { id: "warehouse", en: "Warehouse", ar: "المخازن" },
];

/** Which threshold fields a type uses — drives the form and validation. */
export const SMART_ALERT_TYPE_FIELDS: Record<
  SmartAlertType,
  {
    scopes: readonly SmartAlertScope[];
    leadDays: boolean;
    graceDays: boolean;
    criticalDays: boolean;
    creditTerms: boolean | "sales";
    minAmount: boolean;
    stockMode: boolean;
    arrival: boolean;
  }
> = {
  low_stock: {
    scopes: ["all"],
    leadDays: false,
    graceDays: false,
    criticalDays: false,
    creditTerms: false,
    minAmount: false,
    stockMode: true,
    arrival: false,
  },
  overdue_ar: {
    scopes: ["all"],
    leadDays: false,
    graceDays: true,
    criticalDays: true,
    creditTerms: true,
    minAmount: true,
    stockMode: false,
    arrival: false,
  },
  due_invoice: {
    scopes: ["purchase", "sales"],
    leadDays: true,
    graceDays: false,
    criticalDays: true,
    creditTerms: "sales",
    minAmount: true,
    stockMode: false,
    arrival: false,
  },
  container_arrival: {
    scopes: ["all"],
    leadDays: true,
    graceDays: false,
    criticalDays: true,
    creditTerms: false,
    minAmount: false,
    stockMode: false,
    arrival: true,
  },
  cheque_due: {
    scopes: ["all"],
    leadDays: true,
    graceDays: false,
    criticalDays: true,
    creditTerms: false,
    minAmount: true,
    stockMode: false,
    arrival: false,
  },
};

export class AlertRuleError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "AlertRuleError";
  }
}

const DEFAULT_RULE_BASE: Omit<SmartAlertRuleFormValues, "code" | "nameEn" | "nameAr" | "type" | "scope"> = {
  leadDays: 0,
  graceDays: 1,
  criticalDays: null,
  creditTermsDays: 0,
  minAmount: 0,
  stockMode: "below_min",
  notifyOnArrival: false,
  visibleRoles: [],
  status: "active",
  notes: "",
};

/** Interim defaults — mirror SMART_ALERT_INTERIM_THRESHOLDS (DEC-TA2-SAN-THR). */
export const DEFAULT_ALERT_RULES: readonly SmartAlertRuleFormValues[] = [
  {
    ...DEFAULT_RULE_BASE,
    code: "ALR-STK",
    nameEn: "Stock at or below minimum",
    nameAr: "مخزون عند الحد الأدنى أو أقل",
    type: "low_stock",
    scope: "all",
    visibleRoles: ["owner", "manager", "purchasing", "warehouse"],
  },
  {
    ...DEFAULT_RULE_BASE,
    code: "ALR-AR",
    nameEn: "Overdue customer balances",
    nameAr: "أرصدة عملاء متأخرة",
    type: "overdue_ar",
    scope: "all",
    graceDays: 1,
    criticalDays: 91,
    creditTermsDays: 0,
    visibleRoles: ["owner", "manager", "finance_manager", "accountant", "sales"],
  },
  {
    ...DEFAULT_RULE_BASE,
    code: "ALR-AP-DUE",
    nameEn: "Supplier invoices due",
    nameAr: "فواتير موردين مستحقة",
    type: "due_invoice",
    scope: "purchase",
    leadDays: 7,
    visibleRoles: ["owner", "manager", "finance_manager", "accountant", "purchasing"],
  },
  {
    ...DEFAULT_RULE_BASE,
    code: "ALR-AR-DUE",
    nameEn: "Sales invoices due (credit terms)",
    nameAr: "فواتير بيع مستحقة (شروط الائتمان)",
    type: "due_invoice",
    scope: "sales",
    leadDays: 7,
    creditTermsDays: 30,
    visibleRoles: ["owner", "manager", "finance_manager", "accountant", "sales"],
  },
  {
    ...DEFAULT_RULE_BASE,
    code: "ALR-CTR",
    nameEn: "Container arrival",
    nameAr: "وصول الحاويات",
    type: "container_arrival",
    scope: "all",
    leadDays: 3,
    notifyOnArrival: true,
    visibleRoles: ["owner", "manager", "purchasing", "warehouse"],
  },
  {
    ...DEFAULT_RULE_BASE,
    code: "ALR-CHQ",
    nameEn: "Cheques due",
    nameAr: "شيكات مستحقة",
    type: "cheque_due",
    scope: "all",
    leadDays: 7,
    criticalDays: 14,
    visibleRoles: ["owner", "manager", "finance_manager", "accountant"],
  },
];

export const EMPTY_ALERT_RULE_FORM: SmartAlertRuleFormValues = {
  ...DEFAULT_RULE_BASE,
  code: "",
  nameEn: "",
  nameAr: "",
  type: "low_stock",
  scope: "all",
};

/* ─────────────────────────── store plumbing ─────────────────────────── */

type Listener = () => void;
const listeners = new Set<Listener>();
let rules: SmartAlertRuleRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function emit() {
  for (const l of listeners) l();
}

const ROLE_IDS = new Set(SMART_ALERT_ROLES.map((r) => r.id));

function isRule(v: unknown): v is SmartAlertRuleRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<SmartAlertRuleRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.code === "string" &&
    typeof r.type === "string" &&
    SMART_ALERT_TYPES.includes(r.type as SmartAlertType)
  );
}

function intOr(v: unknown, fallback: number) {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : fallback;
}

function normalizeRule(raw: SmartAlertRuleRecord): SmartAlertRuleRecord {
  const fields = SMART_ALERT_TYPE_FIELDS[raw.type];
  const scope = fields.scopes.includes(raw.scope) ? raw.scope : fields.scopes[0]!;
  return {
    id: raw.id,
    code: raw.code.trim().toUpperCase(),
    nameEn: (typeof raw.nameEn === "string" ? raw.nameEn.trim() : "") || (typeof raw.nameAr === "string" ? raw.nameAr.trim() : ""),
    nameAr: typeof raw.nameAr === "string" ? raw.nameAr.trim() : "",
    type: raw.type,
    scope,
    leadDays: intOr(raw.leadDays, 0),
    graceDays: Math.max(1, intOr(raw.graceDays, 1)),
    criticalDays: raw.criticalDays == null ? null : Math.max(1, intOr(raw.criticalDays, 1)),
    creditTermsDays: intOr(raw.creditTermsDays, 0),
    minAmount: typeof raw.minAmount === "number" && raw.minAmount > 0 ? raw.minAmount : 0,
    stockMode: raw.stockMode === "out_only" ? "out_only" : "below_min",
    notifyOnArrival: Boolean(raw.notifyOnArrival),
    visibleRoles: Array.isArray(raw.visibleRoles)
      ? [...new Set(raw.visibleRoles.filter((r) => ROLE_IDS.has(r)))]
      : [],
    status: raw.status === "inactive" ? "inactive" : "active",
    notes: typeof raw.notes === "string" ? raw.notes : "",
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || raw.createdAt || nowIso(),
  };
}

function buildDefaults(stamp = nowIso()): SmartAlertRuleRecord[] {
  return DEFAULT_ALERT_RULES.map((values, i) =>
    normalizeRule({ ...values, id: `alr-${String(i + 1).padStart(4, "0")}`, createdAt: stamp, updatedAt: stamp }),
  );
}

function persist() {
  saveJsonRecords(ALERT_RULES_STORAGE_KEY, rules, normalizeRule);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(ALERT_RULES_STORAGE_KEY, isRule, normalizeRule);
  if (stored) {
    rules = stored;
    // Rule types added after first run (e.g. cheque_due, TA3-CHQ-04) are seeded once.
    const missing = DEFAULT_ALERT_RULES.filter(
      (d) => !rules.some((r) => r.type === d.type && r.scope === d.scope) && !rules.some((r) => r.code === d.code),
    );
    if (missing.length > 0) {
      const stamp = nowIso();
      for (const values of missing) {
        rules = [
          ...rules,
          normalizeRule({ ...values, id: generatePrefixedId("alr", rules.map((r) => r.id)), createdAt: stamp, updatedAt: stamp }),
        ];
      }
      persist();
    }
  } else {
    rules = buildDefaults();
    persist();
  }
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  queueMicrotask(() => {
    applyStored();
    emit();
  });
}

function ensureHydrated() {
  if (hydrated) return;
  if (!canUseBrowserStorage()) {
    // SSR / tests without storage — interim defaults in memory.
    if (rules.length === 0) rules = buildDefaults();
    return;
  }
  applyStored();
  scheduleStoreEmit(emit);
}

export function subscribeAlertRules(listener: Listener) {
  listeners.add(listener);
  scheduleHydrate();
  return () => listeners.delete(listener);
}

const EMPTY: readonly SmartAlertRuleRecord[] = [];

export function useAlertRules(): readonly SmartAlertRuleRecord[] {
  return useSyncExternalStore(subscribeAlertRules, () => rules, () => EMPTY);
}

export function useAlertRulesHydrated(): boolean {
  return useSyncExternalStore(subscribeAlertRules, () => hydrated, () => false);
}

export function listAlertRules(): readonly SmartAlertRuleRecord[] {
  ensureHydrated();
  return rules;
}

export function getAlertRuleById(id: string): SmartAlertRuleRecord | undefined {
  return listAlertRules().find((r) => r.id === id);
}

/** Active rule that governs a (type, scope) pair, if any. */
export function activeAlertRule(
  type: SmartAlertType,
  scope: SmartAlertScope,
  source: readonly SmartAlertRuleRecord[] = listAlertRules(),
): SmartAlertRuleRecord | undefined {
  return source.find((r) => r.status === "active" && r.type === type && r.scope === scope);
}

/* ─────────────────────────── validation + CRUD ─────────────────────────── */

export function validateAlertRule(values: SmartAlertRuleFormValues, selfId?: string) {
  const fields = SMART_ALERT_TYPE_FIELDS[values.type];
  if (!fields) throw new AlertRuleError("invalid-type");
  if (!values.nameAr.trim()) throw new AlertRuleError("name-required");
  if (!fields.scopes.includes(values.scope)) throw new AlertRuleError("invalid-scope");
  const days = [values.leadDays, values.graceDays, values.creditTermsDays, values.criticalDays ?? 0];
  if (days.some((d) => !Number.isInteger(d) || d < 0 || d > 3650)) throw new AlertRuleError("invalid-days");
  if (fields.graceDays && values.graceDays < 1) throw new AlertRuleError("invalid-days");
  if (fields.criticalDays && values.criticalDays != null) {
    if (values.criticalDays < 1) throw new AlertRuleError("invalid-days");
    if (fields.graceDays && values.criticalDays < values.graceDays) throw new AlertRuleError("critical-before-grace");
  }
  if (!Number.isFinite(values.minAmount) || values.minAmount < 0) throw new AlertRuleError("invalid-amount");
  const code = values.code.trim().toUpperCase();
  if (code && listAlertRules().some((r) => r.id !== selfId && r.code === code)) {
    throw new AlertRuleError("duplicate-code");
  }
  if (
    values.status === "active" &&
    listAlertRules().some(
      (r) => r.id !== selfId && r.status === "active" && r.type === values.type && r.scope === values.scope,
    )
  ) {
    throw new AlertRuleError("duplicate-active");
  }
}

function logRule(record: SmartAlertRuleRecord, action: string, en: string, ar: string) {
  logClientActivity({ entityType: "alert_rule", entityId: record.id, action, summaryEn: en, summaryAr: ar });
}

export function createAlertRule(values: SmartAlertRuleFormValues): SmartAlertRuleRecord {
  ensureHydrated();
  validateAlertRule(values);
  const stamp = nowIso();
  const record = normalizeRule({
    ...values,
    id: generatePrefixedId("alr", rules.map((r) => r.id)),
    code: values.code.trim() || generatePrefixedId("ALR", rules.map((r) => r.code), 3),
    createdAt: stamp,
    updatedAt: stamp,
  });
  rules = [record, ...rules];
  persist();
  emit();
  logRule(record, "create", `Created alert rule ${record.code} (${record.type})`, `إنشاء قاعدة تنبيه ${record.code}`);
  return record;
}

export function updateAlertRule(id: string, values: SmartAlertRuleFormValues): SmartAlertRuleRecord {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) throw new AlertRuleError("not-found");
  validateAlertRule(values, id);
  const next = normalizeRule({
    ...existing,
    ...values,
    code: values.code.trim() || existing.code,
    updatedAt: nowIso(),
  });
  rules = rules.map((r) => (r.id === id ? next : r));
  persist();
  emit();
  logRule(next, "update", `Updated alert rule ${next.code}`, `تحديث قاعدة تنبيه ${next.code}`);
  return next;
}

export function setAlertRuleStatus(id: string, status: SmartAlertRuleRecord["status"]): SmartAlertRuleRecord {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) throw new AlertRuleError("not-found");
  const { id: _id, createdAt: _c, updatedAt: _u, ...values } = existing;
  void _id;
  void _c;
  void _u;
  return updateAlertRule(id, { ...values, status });
}

export function deleteAlertRule(id: string): void {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) return;
  rules = rules.filter((r) => r.id !== id);
  retirePrefixedId(existing.id, existing.code); // AM-12
  persist();
  emit();
  logRule(existing, "delete", `Deleted alert rule ${existing.code}`, `حذف قاعدة تنبيه ${existing.code}`);
}

/** Re-create any interim default whose (type, scope) has no rule at all. */
export function restoreDefaultAlertRules(): number {
  ensureHydrated();
  let added = 0;
  for (const values of DEFAULT_ALERT_RULES) {
    if (rules.some((r) => r.type === values.type && r.scope === values.scope)) continue;
    const code = rules.some((r) => r.code === values.code) ? "" : values.code;
    createAlertRule({ ...values, code });
    added += 1;
  }
  return added;
}

export function ruleFormValues(rule: SmartAlertRuleRecord): SmartAlertRuleFormValues {
  const { id: _id, createdAt: _c, updatedAt: _u, ...values } = rule;
  void _id;
  void _c;
  void _u;
  return { ...values, visibleRoles: [...values.visibleRoles] };
}

/** True when the rule targets everyone or includes the role. */
export function ruleVisibleTo(rule: Pick<SmartAlertRuleRecord, "visibleRoles"> | undefined, role: SmartAlertRoleId | "all") {
  if (role === "all" || !rule || rule.visibleRoles.length === 0) return true;
  return rule.visibleRoles.includes(role);
}

export function __resetAlertRulesForTests(next?: SmartAlertRuleRecord[]): void {
  rules = next ?? buildDefaults();
  hydrated = true;
  hydrateScheduled = false;
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(ALERT_RULES_STORAGE_KEY, reloadFromStorageForTransaction);
