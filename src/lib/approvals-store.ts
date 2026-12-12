"use client";

/**
 * TA2-APW-* — Configurable approval rules and request records (browser-local).
 *
 * This module stores workflow state and UI-guided transitions only.
 * It does NOT provide tamper-proof authorization — users with devtools can
 * mutate localStorage. Server-enforced RBAC requires CR-AUTH-01 per Annex 02 §8.5.
 *
 * Workflow (TA2-APW-02):
 *   draft ──submit──► pending_approval ──approve (all steps)──► approved
 *                          │  ├─reject──► rejected
 *                          │  └─return──► returned_for_modification ──resubmit──► resubmitted ─┐
 *                          └──────────────────── cancel ◄──────────────────────────────────────┘
 * approved / rejected / cancelled are terminal (append-only history).
 */

import { useSyncExternalStore } from "react";

import { currentActivityActor } from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
  retirePrefixedId,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  ApprovalEvent,
  ApprovalEventKind,
  ApprovalOperationType,
  ApprovalRequestRecord,
  ApprovalRequestStatus,
  ApprovalRoleId,
  ApprovalRuleFormValues,
  ApprovalRuleRecord,
  ApprovalRuleStatus,
  ApprovalStep,
} from "@/types/approval-workflow";
import { registerStorageReloader } from "@/lib/storage-transaction";

const RULES_KEY = "azzam-marine:approval-rules:v1";
const REQUESTS_KEY = "azzam-marine:approval-requests:v1";

/* ─────────────────────────── Catalogs ─────────────────────────── */

export const APPROVAL_OPERATION_TYPES: readonly ApprovalOperationType[] = [
  "discount_above_threshold",
  "purchase_invoice_above_threshold",
  "selling_price_change",
  "stock_adjustment",
  "profit_distribution",
  "fiscal_year_close",
  "partner_withdrawal",
  "other",
];

export type ApprovalThresholdUnit = "percent" | "egp" | "qty" | "none";

export interface ApprovalOperationMeta {
  unit: ApprovalThresholdUnit;
  /** True when a transaction screen already raises / honours requests. */
  gateWired: boolean;
  moduleHref: string | null;
}

/**
 * Operation catalog (interim for `DEC-TA2-APW-OPS`). `gateWired` is honest:
 * sales-invoice discounts and purchase-invoice totals block posting, and manual
 * price-list line changes above a `selling_price_change` threshold are held
 * until approved; other operations record rules + manual requests only.
 */
export const APPROVAL_OPERATION_META: Record<ApprovalOperationType, ApprovalOperationMeta> = {
  discount_above_threshold: { unit: "percent", gateWired: true, moduleHref: "/sales-invoices" },
  purchase_invoice_above_threshold: { unit: "egp", gateWired: true, moduleHref: "/purchase-invoices" },
  selling_price_change: { unit: "percent", gateWired: true, moduleHref: "/price-lists" },
  stock_adjustment: { unit: "qty", gateWired: false, moduleHref: "/stock-adjustments" },
  profit_distribution: { unit: "egp", gateWired: false, moduleHref: "/partners" },
  fiscal_year_close: { unit: "none", gateWired: false, moduleHref: "/fiscal-years" },
  partner_withdrawal: { unit: "egp", gateWired: false, moduleHref: "/partners" },
  other: { unit: "none", gateWired: false, moduleHref: null },
};

export const APPROVAL_ROLES: readonly { id: ApprovalRoleId; en: string; ar: string }[] = [
  { id: "manager", en: "Manager", ar: "مدير" },
  { id: "finance_manager", en: "Finance manager", ar: "المدير المالي" },
  { id: "owner", en: "Owner", ar: "المالك" },
  { id: "system_admin", en: "System Administrator", ar: "مدير النظام" },
];

export function approvalRoleById(id: ApprovalRoleId | null | undefined) {
  return APPROVAL_ROLES.find((r) => r.id === id) ?? null;
}

/** Open = still awaiting someone's action. */
export const OPEN_REQUEST_STATUSES: readonly ApprovalRequestStatus[] = [
  "draft",
  "pending_approval",
  "resubmitted",
  "returned_for_modification",
];

/** Awaiting an approver decision. */
export function isAwaitingDecision(status: ApprovalRequestStatus): boolean {
  return status === "pending_approval" || status === "resubmitted";
}

export function isTerminalStatus(status: ApprovalRequestStatus): boolean {
  return status === "approved" || status === "rejected" || status === "cancelled";
}

export type ApprovalAction = "submit" | "approve" | "reject" | "return" | "resubmit" | "cancel";

/** Transitions allowed from a status (UI guidance; mirrored by store guards). */
export function approvalActionsFor(status: ApprovalRequestStatus): ApprovalAction[] {
  switch (status) {
    case "draft":
      return ["submit", "cancel"];
    case "pending_approval":
    case "resubmitted":
      return ["approve", "return", "reject", "cancel"];
    case "returned_for_modification":
      return ["resubmit", "cancel"];
    default:
      return [];
  }
}

export class ApprovalError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ApprovalError";
  }
}

/* ─────────────────────────── Store plumbing ─────────────────────────── */

type Listener = () => void;
const listeners = new Set<Listener>();

let rules: readonly ApprovalRuleRecord[] = [];
let requests: readonly ApprovalRequestRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isRule(value: unknown): value is ApprovalRuleRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ApprovalRuleRecord>;
  return typeof r.id === "string" && typeof r.operationType === "string";
}

function isRequest(value: unknown): value is ApprovalRequestRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ApprovalRequestRecord>;
  return typeof r.id === "string" && typeof r.status === "string";
}

function roleIdFromNames(en: string | undefined): ApprovalRoleId | null {
  const v = (en ?? "").trim().toLowerCase();
  return APPROVAL_ROLES.find((r) => r.en.toLowerCase() === v)?.id ?? null;
}

function normalizeRule(raw: ApprovalRuleRecord): ApprovalRuleRecord {
  const status: ApprovalRuleStatus = raw.status === "inactive" ? "inactive" : "active";
  const roleId = raw.requiredRoleId ?? roleIdFromNames(raw.requiredRoleEn);
  const role = approvalRoleById(roleId);
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    conditionNote: raw.conditionNote?.trim() ?? "",
    requiredRoleId: roleId,
    requiredRoleEn: role?.en ?? (raw.requiredRoleEn?.trim() || "Manager"),
    requiredRoleAr: role?.ar ?? (raw.requiredRoleAr?.trim() || "مدير"),
    threshold: raw.threshold == null || Number.isNaN(Number(raw.threshold)) ? null : Number(raw.threshold),
    sequence: Math.max(1, Math.round(Number(raw.sequence) || 1)),
    effectiveDate: raw.effectiveDate || todayIsoDate(),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
    status,
  };
}

function parseNumeric(value: string | null | undefined): number | null {
  if (!value) return null;
  const n = Number.parseFloat(value.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Fill chain / history for records written before the full workflow existed. */
function normalizeRequest(raw: ApprovalRequestRecord): ApprovalRequestRecord {
  const steps: ApprovalStep[] =
    Array.isArray(raw.steps) && raw.steps.length > 0
      ? raw.steps
      : [
          {
            sequence: 1,
            ruleId: raw.ruleId ?? null,
            ruleCode: null,
            roleEn: "Manager",
            roleAr: "مدير",
            status:
              raw.status === "approved"
                ? "approved"
                : raw.status === "rejected"
                  ? "rejected"
                  : raw.status === "returned_for_modification"
                    ? "returned"
                    : raw.status === "cancelled" || raw.status === "draft"
                      ? "waiting"
                      : "pending",
            deciderUserId: raw.approverUserId ?? null,
            deciderNameEn: raw.approverNameEn ?? null,
            deciderNameAr: raw.approverNameAr ?? null,
            decidedAt: raw.decisionAt ?? null,
            comment: raw.rejectionReason ?? null,
          },
        ];
  const history: ApprovalEvent[] =
    Array.isArray(raw.history) && raw.history.length > 0
      ? raw.history
      : [
          {
            id: `${raw.id}-e1`,
            kind: raw.status === "draft" ? "created_draft" : "submitted",
            at: raw.requestedAt,
            actorUserId: raw.requesterUserId,
            actorNameEn: raw.requesterNameEn,
            actorNameAr: raw.requesterNameAr,
            actorRoleEn: "",
            actorRoleAr: "",
            comment: raw.reason || null,
            proposedValue: raw.proposedValue,
          },
          ...(raw.decisionAt && (raw.status === "approved" || raw.status === "rejected")
            ? [
                {
                  id: `${raw.id}-e2`,
                  kind: raw.status as ApprovalEventKind,
                  at: raw.decisionAt,
                  actorUserId: raw.approverUserId ?? "",
                  actorNameEn: raw.approverNameEn ?? "",
                  actorNameAr: raw.approverNameAr ?? "",
                  actorRoleEn: "",
                  actorRoleAr: "",
                  comment: raw.rejectionReason ?? null,
                },
              ]
            : []),
        ];
  return {
    ...raw,
    ruleId: raw.ruleId ?? null,
    proposedNumeric: raw.proposedNumeric ?? parseNumeric(raw.proposedValue),
    thresholdNumeric: raw.thresholdNumeric ?? null,
    steps,
    history,
    updatedAt: raw.updatedAt ?? raw.decisionAt ?? raw.requestedAt,
  };
}

function loadRequests(): ApprovalRequestRecord[] {
  const storage = getBrowserLocalStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: number; records?: unknown };
    if (parsed?.version !== 1 || !Array.isArray(parsed.records)) return [];
    return parsed.records.filter(isRequest).map(normalizeRequest);
  } catch {
    return [];
  }
}

function saveRequests(): void {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
  storage.setItem(REQUESTS_KEY, JSON.stringify({ version: 1, records: requests }));
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const storedRules = loadJsonRecords(RULES_KEY, isRule, normalizeRule);
  rules = storedRules ?? [];
  if (!storedRules) saveJsonRecords(RULES_KEY, rules, normalizeRule);
  requests = loadRequests();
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
  if (hydrated || !canUseBrowserStorage()) return;
  applyStored();
  scheduleStoreEmit(emit);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  scheduleHydrate();
  if (hydrated) {
    queueMicrotask(() => {
      if (listeners.has(listener)) listener();
    });
  }
  return () => listeners.delete(listener);
}

/** Stable server snapshots — a fresh `[]` per call loops useSyncExternalStore. */
const EMPTY_RULES: readonly ApprovalRuleRecord[] = [];
const EMPTY_REQUESTS: readonly ApprovalRequestRecord[] = [];

export function useApprovalRules(): readonly ApprovalRuleRecord[] {
  return useSyncExternalStore(subscribe, () => rules, () => EMPTY_RULES);
}

export function useApprovalRequests(): readonly ApprovalRequestRecord[] {
  return useSyncExternalStore(subscribe, () => requests, () => EMPTY_REQUESTS);
}

/** True once localStorage has been read (false during SSR / first paint). */
export function useApprovalsHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

export function listApprovalRules(): readonly ApprovalRuleRecord[] {
  ensureHydrated();
  return rules;
}

export function listApprovalRequests(): readonly ApprovalRequestRecord[] {
  ensureHydrated();
  return requests;
}

export function getApprovalRuleById(id: string): ApprovalRuleRecord | undefined {
  return listApprovalRules().find((r) => r.id === id);
}

export function getApprovalRequestById(id: string): ApprovalRequestRecord | undefined {
  return listApprovalRequests().find((r) => r.id === id);
}

/* ─────────────────────────── Rules (TA2-APW-01) ─────────────────────────── */

export const EMPTY_APPROVAL_RULE_FORM: ApprovalRuleFormValues = {
  code: "",
  operationType: "discount_above_threshold",
  threshold: 10,
  conditionNote: "",
  requiredRoleId: "manager",
  requiredRoleEn: "Manager",
  requiredRoleAr: "مدير",
  sequence: 1,
  effectiveDate: todayIsoDate(),
  status: "active",
};

function validateRuleValues(values: ApprovalRuleFormValues) {
  if (values.threshold != null && (!Number.isFinite(values.threshold) || values.threshold < 0)) {
    throw new ApprovalError("invalid-threshold");
  }
  if (
    APPROVAL_OPERATION_META[values.operationType]?.unit === "percent" &&
    values.threshold != null &&
    values.threshold > 100
  ) {
    throw new ApprovalError("invalid-threshold");
  }
  if (!values.effectiveDate || !/^\d{4}-\d{2}-\d{2}$/.test(values.effectiveDate)) {
    throw new ApprovalError("invalid-date");
  }
  if (!Number.isFinite(values.sequence) || values.sequence < 1) {
    throw new ApprovalError("invalid-sequence");
  }
}

function logRule(record: ApprovalRuleRecord, action: string, en: string, ar: string) {
  logClientActivity({
    entityType: "approval_rule",
    entityId: record.id,
    action,
    summaryEn: en,
    summaryAr: ar,
  });
}

export function createApprovalRule(values: ApprovalRuleFormValues): ApprovalRuleRecord {
  ensureHydrated();
  validateRuleValues(values);
  const code = values.code.trim().toUpperCase();
  if (code && rules.some((r) => r.code === code)) throw new ApprovalError("duplicate-code");
  const stamp = nowIso();
  const record = normalizeRule({
    id: generatePrefixedId(
      "apr",
      rules.map((r) => r.id),
    ),
    code:
      code ||
      generatePrefixedId(
        "APR",
        rules.map((r) => r.code),
        3,
      ),
    operationType: values.operationType,
    threshold: values.threshold,
    conditionNote: values.conditionNote,
    requiredRoleId: values.requiredRoleId ?? null,
    requiredRoleEn: values.requiredRoleEn,
    requiredRoleAr: values.requiredRoleAr,
    sequence: values.sequence,
    effectiveDate: values.effectiveDate,
    status: values.status,
    createdAt: stamp,
    updatedAt: stamp,
  });
  rules = [record, ...rules];
  saveJsonRecords(RULES_KEY, rules, normalizeRule);
  emit();
  logRule(
    record,
    "create",
    `Created approval rule ${record.code} (${record.operationType})`,
    `إنشاء قاعدة موافقة ${record.code}`,
  );
  return record;
}

export function updateApprovalRule(
  id: string,
  values: ApprovalRuleFormValues,
): ApprovalRuleRecord | undefined {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) return undefined;
  validateRuleValues(values);
  const code = values.code.trim().toUpperCase() || existing.code;
  if (rules.some((r) => r.id !== id && r.code === code)) throw new ApprovalError("duplicate-code");
  const next = normalizeRule({
    ...existing,
    ...values,
    code,
    updatedAt: nowIso(),
  });
  rules = rules.map((r) => (r.id === id ? next : r));
  saveJsonRecords(RULES_KEY, rules, normalizeRule);
  emit();
  logRule(next, "update", `Updated approval rule ${next.code}`, `تحديث قاعدة موافقة ${next.code}`);
  return next;
}

export function setApprovalRuleStatus(id: string, status: ApprovalRuleStatus): ApprovalRuleRecord {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) throw new ApprovalError("not-found");
  const next = normalizeRule({ ...existing, status, updatedAt: nowIso() });
  rules = rules.map((r) => (r.id === id ? next : r));
  saveJsonRecords(RULES_KEY, rules, normalizeRule);
  emit();
  logRule(
    next,
    status === "active" ? "activate" : "deactivate",
    `${status === "active" ? "Activated" : "Deactivated"} approval rule ${next.code}`,
    `${status === "active" ? "تفعيل" : "إيقاف"} قاعدة موافقة ${next.code}`,
  );
  return next;
}

/** Requests that reference a rule (directly or as a chain step). */
export function requestsForRule(ruleId: string): ApprovalRequestRecord[] {
  return listApprovalRequests().filter(
    (r) => r.ruleId === ruleId || (r.steps ?? []).some((s) => s.ruleId === ruleId),
  );
}

/**
 * Delete only an unused rule — once a request references it the rule is part
 * of the approval record (TA2-APW-03) and may only be deactivated.
 */
export function deleteApprovalRule(id: string): void {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) throw new ApprovalError("not-found");
  if (requestsForRule(id).length > 0) throw new ApprovalError("rule-in-use");
  rules = rules.filter((r) => r.id !== id);
  retirePrefixedId(existing.id, existing.code); // AM-12
  saveJsonRecords(RULES_KEY, rules, normalizeRule);
  emit();
  logRule(existing, "delete", `Deleted approval rule ${existing.code}`, `حذف قاعدة موافقة ${existing.code}`);
}

/** Annex 02 §8.1 illustrative rules — created only on explicit user action. */
export function createAnnexExampleRules(): ApprovalRuleRecord[] {
  ensureHydrated();
  const today = todayIsoDate();
  const examples: ApprovalRuleFormValues[] = [
    {
      code: "DISC-10",
      operationType: "discount_above_threshold",
      threshold: 10,
      conditionNote: "Discount above 10% → manager approval",
      requiredRoleId: "manager",
      requiredRoleEn: "Manager",
      requiredRoleAr: "مدير",
      sequence: 1,
      effectiveDate: today,
      status: "active",
    },
    {
      code: "PI-100K",
      operationType: "purchase_invoice_above_threshold",
      threshold: 100_000,
      conditionNote: "Purchase invoice above 100,000 EGP → owner approval",
      requiredRoleId: "owner",
      requiredRoleEn: "Owner",
      requiredRoleAr: "المالك",
      sequence: 1,
      effectiveDate: today,
      status: "active",
    },
    {
      code: "PRICE-CHG",
      operationType: "selling_price_change",
      threshold: null,
      conditionNote: "Selling-price modification → approval",
      requiredRoleId: "manager",
      requiredRoleEn: "Manager",
      requiredRoleAr: "مدير",
      sequence: 1,
      effectiveDate: today,
      status: "active",
    },
  ];
  const created: ApprovalRuleRecord[] = [];
  for (const ex of examples) {
    if (rules.some((r) => r.code === ex.code)) continue;
    created.push(createApprovalRule(ex));
  }
  return created;
}

export function activeRulesForOperation(
  operationType: ApprovalOperationType,
  asOfDate?: string,
): ApprovalRuleRecord[] {
  const d = (asOfDate || todayIsoDate()).slice(0, 10);
  return listApprovalRules().filter(
    (r) => r.status === "active" && r.operationType === operationType && r.effectiveDate <= d,
  );
}

/** Returns matching rules when proposed value meets / exceeds thresholds. */
export function rulesRequiringApproval(
  operationType: ApprovalOperationType,
  context: { proposedNumeric?: number },
): ApprovalRuleRecord[] {
  const active = activeRulesForOperation(operationType);
  if (context.proposedNumeric == null) return active;
  return active.filter((r) => {
    if (r.threshold == null) return true;
    return context.proposedNumeric! >= r.threshold;
  });
}

/**
 * TA2-APW-01-05 — approval chain for an operation/value: one step per
 * sequence level, using the strictest matching rule at each level.
 */
export function approvalChainFor(
  operationType: ApprovalOperationType,
  proposedNumeric: number | null | undefined,
  explicitRuleId?: string | null,
): ApprovalRuleRecord[] {
  const matching = rulesRequiringApproval(
    operationType,
    proposedNumeric == null ? {} : { proposedNumeric },
  );
  const explicit = explicitRuleId ? getApprovalRuleById(explicitRuleId) : undefined;
  const pool = explicit && !matching.some((r) => r.id === explicit.id) ? [...matching, explicit] : matching;
  const bySeq = new Map<number, ApprovalRuleRecord>();
  for (const r of pool) {
    const cur = bySeq.get(r.sequence);
    if (!cur || (r.threshold ?? -1) > (cur.threshold ?? -1)) bySeq.set(r.sequence, r);
  }
  return [...bySeq.values()].sort((a, b) => a.sequence - b.sequence);
}

/* ─────────────────────────── Requests (TA2-APW-02/03) ─────────────────────────── */

function makeEvent(
  record: Pick<ApprovalRequestRecord, "id" | "history">,
  kind: ApprovalEventKind,
  extra?: Partial<ApprovalEvent>,
): ApprovalEvent {
  const actor = currentActivityActor();
  return {
    id: `${record.id}-e${(record.history?.length ?? 0) + 1}`,
    kind,
    at: nowIso(),
    actorUserId: actor.userId,
    actorNameEn: actor.nameEn,
    actorNameAr: actor.nameAr,
    actorRoleEn: actor.roleEn,
    actorRoleAr: actor.roleAr,
    ...extra,
  };
}

function buildSteps(chain: ApprovalRuleRecord[], firstPending: boolean): ApprovalStep[] {
  const base: Omit<ApprovalStep, "status">[] =
    chain.length > 0
      ? chain.map((r, i) => ({
          sequence: i + 1,
          ruleId: r.id,
          ruleCode: r.code,
          roleEn: r.requiredRoleEn,
          roleAr: r.requiredRoleAr,
        }))
      : [{ sequence: 1, ruleId: null, ruleCode: null, roleEn: "Manager", roleAr: "مدير" }];
  return base.map((s, i) => ({ ...s, status: firstPending && i === 0 ? "pending" : "waiting" }));
}

function persistRequest(next: ApprovalRequestRecord) {
  requests = requests.some((r) => r.id === next.id)
    ? requests.map((r) => (r.id === next.id ? next : r))
    : [next, ...requests];
  saveRequests();
  emit();
}

function logRequest(record: ApprovalRequestRecord, action: string, en: string, ar: string) {
  logClientActivity({
    entityType: "approval_request",
    entityId: record.id,
    action,
    summaryEn: en,
    summaryAr: ar,
  });
}

export interface CreateApprovalRequestInput {
  ruleId?: string | null;
  operationType: ApprovalOperationType;
  entityType: string;
  entityId: string;
  originalValue: string;
  proposedValue: string;
  reason: string;
  relatedTransactionId?: string;
  /** Comparable value for thresholds; parsed from `proposedValue` when omitted. */
  proposedNumeric?: number | null;
  /** Save as Draft instead of submitting. */
  asDraft?: boolean;
}

export function createApprovalRequest(input: CreateApprovalRequestInput): ApprovalRequestRecord {
  ensureHydrated();
  if (!input.entityId.trim()) throw new ApprovalError("entity-required");
  const proposedNumeric =
    input.proposedNumeric !== undefined ? input.proposedNumeric : parseNumeric(input.proposedValue);
  const sameTarget = (r: ApprovalRequestRecord) =>
    r.entityType === input.entityType &&
    r.entityId === input.entityId &&
    r.operationType === input.operationType;

  if (requests.some((r) => sameTarget(r) && isAwaitingDecision(r.status) && r.proposedValue === input.proposedValue)) {
    throw new ApprovalError("duplicate-pending");
  }

  // One open request per transaction: older drafts / returned requests are superseded.
  for (const old of requests.filter(
    (r) => sameTarget(r) && (r.status === "draft" || r.status === "returned_for_modification"),
  )) {
    const stamp = nowIso();
    persistRequest({
      ...old,
      status: "cancelled",
      updatedAt: stamp,
      history: [...(old.history ?? []), makeEvent(old, "superseded")],
    });
  }

  const chain = approvalChainFor(input.operationType, proposedNumeric, input.ruleId);
  const thresholdNumeric = chain.reduce<number | null>(
    (max, r) => (r.threshold == null ? max : max == null ? r.threshold : Math.max(max, r.threshold)),
    null,
  );
  const actor = currentActivityActor();
  const stamp = nowIso();
  const draft = Boolean(input.asDraft);
  const id = generatePrefixedId(
    "arq",
    requests.map((r) => r.id),
  );
  const record: ApprovalRequestRecord = {
    id,
    ruleId: input.ruleId ?? chain[0]?.id ?? null,
    operationType: input.operationType,
    entityType: input.entityType,
    entityId: input.entityId.trim(),
    status: draft ? "draft" : "pending_approval",
    requesterUserId: actor.userId,
    requesterNameEn: actor.nameEn,
    requesterNameAr: actor.nameAr,
    originalValue: input.originalValue,
    proposedValue: input.proposedValue,
    reason: input.reason.trim(),
    requestedAt: stamp,
    relatedTransactionId: input.relatedTransactionId ?? null,
    proposedNumeric,
    thresholdNumeric,
    steps: buildSteps(chain, !draft),
    history: [],
    updatedAt: stamp,
  };
  record.history = [
    makeEvent(record, draft ? "created_draft" : "submitted", {
      comment: record.reason || null,
      proposedValue: record.proposedValue,
    }),
  ];
  persistRequest(record);
  logRequest(
    record,
    "create",
    `Approval ${draft ? "draft saved" : "requested"} for ${input.operationType} (${record.entityId})`,
    `${draft ? "حفظ مسودة طلب موافقة" : "طلب موافقة"} لـ ${input.operationType} (${record.entityId})`,
  );
  return record;
}

function requireRequest(id: string): ApprovalRequestRecord {
  ensureHydrated();
  const existing = requests.find((r) => r.id === id);
  if (!existing) throw new ApprovalError("not-found");
  return existing;
}

function guard(existing: ApprovalRequestRecord, action: ApprovalAction) {
  if (!approvalActionsFor(existing.status).includes(action)) {
    throw new ApprovalError("invalid-transition");
  }
}

/** Current step awaiting a decision (first `pending`). */
export function currentApprovalStep(record: ApprovalRequestRecord): ApprovalStep | null {
  return (record.steps ?? []).find((s) => s.status === "pending") ?? null;
}

export function submitDraftRequest(id: string): ApprovalRequestRecord {
  const existing = requireRequest(id);
  guard(existing, "submit");
  const stamp = nowIso();
  const steps = (existing.steps ?? []).map((s, i) => ({ ...s, status: i === 0 ? ("pending" as const) : ("waiting" as const) }));
  const next: ApprovalRequestRecord = {
    ...existing,
    status: "pending_approval",
    requestedAt: stamp,
    steps,
    updatedAt: stamp,
    history: [...(existing.history ?? []), makeEvent(existing, "submitted", { proposedValue: existing.proposedValue })],
  };
  persistRequest(next);
  logRequest(next, "submitted", `Approval request ${id} submitted`, `تقديم طلب الموافقة ${id}`);
  return next;
}

export function approveRequest(id: string, comment?: string): ApprovalRequestRecord {
  const existing = requireRequest(id);
  guard(existing, "approve");
  const actor = currentActivityActor();
  const stamp = nowIso();
  const steps = [...(existing.steps ?? [])];
  const idx = steps.findIndex((s) => s.status === "pending");
  const at = idx === -1 ? 0 : idx;
  if (steps[at]) {
    steps[at] = {
      ...steps[at]!,
      status: "approved",
      deciderUserId: actor.userId,
      deciderNameEn: actor.nameEn,
      deciderNameAr: actor.nameAr,
      decidedAt: stamp,
      comment: comment?.trim() || null,
    };
  }
  const nextIdx = steps.findIndex((s, i) => i > at && s.status === "waiting");
  const final = nextIdx === -1;
  if (!final) steps[nextIdx] = { ...steps[nextIdx]!, status: "pending" };
  const next: ApprovalRequestRecord = {
    ...existing,
    steps,
    status: final ? "approved" : existing.status,
    updatedAt: stamp,
    ...(final
      ? {
          approverUserId: actor.userId,
          approverNameEn: actor.nameEn,
          approverNameAr: actor.nameAr,
          decisionAt: stamp,
        }
      : {}),
    history: [
      ...(existing.history ?? []),
      makeEvent(existing, final ? "approved" : "step_approved", {
        stepSequence: steps[at]?.sequence ?? 1,
        comment: comment?.trim() || null,
      }),
    ],
  };
  persistRequest(next);
  logRequest(
    next,
    final ? "approved" : "step_approved",
    final ? `Approval request ${id} → approved` : `Approval request ${id}: step ${at + 1} approved`,
    final ? `طلب موافقة ${id} ← معتمد` : `طلب موافقة ${id}: اعتماد المرحلة ${at + 1}`,
  );
  return next;
}

function closeStep(
  existing: ApprovalRequestRecord,
  status: "rejected" | "returned",
  comment: string,
) {
  const actor = currentActivityActor();
  const stamp = nowIso();
  const steps = [...(existing.steps ?? [])];
  const idx = Math.max(0, steps.findIndex((s) => s.status === "pending"));
  if (steps[idx]) {
    steps[idx] = {
      ...steps[idx]!,
      status,
      deciderUserId: actor.userId,
      deciderNameEn: actor.nameEn,
      deciderNameAr: actor.nameAr,
      decidedAt: stamp,
      comment,
    };
  }
  return { actor, stamp, steps, seq: steps[idx]?.sequence ?? 1 };
}

export function rejectRequest(id: string, rejectionReason: string): ApprovalRequestRecord {
  const existing = requireRequest(id);
  guard(existing, "reject");
  const reason = rejectionReason.trim();
  if (!reason) throw new ApprovalError("reason-required");
  const { actor, stamp, steps, seq } = closeStep(existing, "rejected", reason);
  const next: ApprovalRequestRecord = {
    ...existing,
    steps,
    status: "rejected",
    rejectionReason: reason,
    approverUserId: actor.userId,
    approverNameEn: actor.nameEn,
    approverNameAr: actor.nameAr,
    decisionAt: stamp,
    updatedAt: stamp,
    history: [...(existing.history ?? []), makeEvent(existing, "rejected", { stepSequence: seq, comment: reason })],
  };
  persistRequest(next);
  logRequest(next, "rejected", `Approval request ${id} → rejected`, `طلب موافقة ${id} ← مرفوض`);
  return next;
}

export function returnRequestForModification(id: string, comment: string): ApprovalRequestRecord {
  const existing = requireRequest(id);
  guard(existing, "return");
  const note = comment.trim();
  if (!note) throw new ApprovalError("reason-required");
  const { stamp, steps, seq } = closeStep(existing, "returned", note);
  const next: ApprovalRequestRecord = {
    ...existing,
    steps,
    status: "returned_for_modification",
    returnComment: note,
    updatedAt: stamp,
    history: [...(existing.history ?? []), makeEvent(existing, "returned", { stepSequence: seq, comment: note })],
  };
  persistRequest(next);
  logRequest(next, "returned", `Approval request ${id} returned for modification`, `إعادة طلب الموافقة ${id} للتعديل`);
  return next;
}

export function resubmitRequest(
  id: string,
  changes: { proposedValue?: string; reason?: string; comment?: string },
): ApprovalRequestRecord {
  const existing = requireRequest(id);
  guard(existing, "resubmit");
  const stamp = nowIso();
  const proposedValue = changes.proposedValue?.trim() || existing.proposedValue;
  const proposedNumeric =
    proposedValue === existing.proposedValue ? existing.proposedNumeric ?? null : parseNumeric(proposedValue);
  // Re-evaluate the chain against the modified value; keep the snapshot if no rule matches now.
  const chain = approvalChainFor(existing.operationType, proposedNumeric, existing.ruleId);
  const steps =
    chain.length > 0
      ? buildSteps(chain, true)
      : (existing.steps ?? []).map((s, i) => ({
          sequence: s.sequence,
          ruleId: s.ruleId,
          ruleCode: s.ruleCode,
          roleEn: s.roleEn,
          roleAr: s.roleAr,
          status: i === 0 ? ("pending" as const) : ("waiting" as const),
        }));
  const next: ApprovalRequestRecord = {
    ...existing,
    status: "resubmitted",
    proposedValue,
    proposedNumeric,
    reason: changes.reason?.trim() || existing.reason,
    steps,
    updatedAt: stamp,
    history: [
      ...(existing.history ?? []),
      makeEvent(existing, "resubmitted", { comment: changes.comment?.trim() || null, proposedValue }),
    ],
  };
  persistRequest(next);
  logRequest(next, "resubmitted", `Approval request ${id} resubmitted`, `إعادة تقديم طلب الموافقة ${id}`);
  return next;
}

export function cancelApprovalRequest(id: string, comment?: string): ApprovalRequestRecord {
  const existing = requireRequest(id);
  guard(existing, "cancel");
  const stamp = nowIso();
  const steps = (existing.steps ?? []).map((s) =>
    s.status === "pending" ? { ...s, status: "waiting" as const } : s,
  );
  const next: ApprovalRequestRecord = {
    ...existing,
    status: "cancelled",
    steps,
    updatedAt: stamp,
    history: [...(existing.history ?? []), makeEvent(existing, "cancelled", { comment: comment?.trim() || null })],
  };
  persistRequest(next);
  logRequest(next, "cancelled", `Approval request ${id} cancelled`, `إلغاء طلب الموافقة ${id}`);
  return next;
}

export function listPendingApprovals(): ApprovalRequestRecord[] {
  return listApprovalRequests().filter((r) => isAwaitingDecision(r.status));
}

/* ─────────────────────────── Reports (TA2-APW-05) ─────────────────────────── */

/** Hours from submission to final decision (approved / rejected), else null. */
export function decisionHours(r: ApprovalRequestRecord): number | null {
  if (!r.decisionAt || (r.status !== "approved" && r.status !== "rejected")) return null;
  const ms = Date.parse(r.decisionAt) - Date.parse(r.requestedAt);
  return Number.isFinite(ms) && ms >= 0 ? ms / 3_600_000 : null;
}

/** Hours an open request has been waiting (from submission / last update). */
export function waitingHours(r: ApprovalRequestRecord, now: number = Date.now()): number | null {
  if (!isAwaitingDecision(r.status)) return null;
  const ms = now - Date.parse(r.requestedAt);
  return Number.isFinite(ms) && ms >= 0 ? ms / 3_600_000 : null;
}

/** Variance of the proposed value above the matched threshold (%), or null. */
export function thresholdExcessPct(r: ApprovalRequestRecord): number | null {
  if (r.proposedNumeric == null || r.thresholdNumeric == null) return null;
  if (r.thresholdNumeric === 0) return r.proposedNumeric > 0 ? 100 : 0;
  return ((r.proposedNumeric - r.thresholdNumeric) / r.thresholdNumeric) * 100;
}

export type ApprovalStatusGroup = "pending" | "approved" | "rejected" | "returned" | "draft" | "cancelled";

export function statusGroup(status: ApprovalRequestStatus): ApprovalStatusGroup {
  if (isAwaitingDecision(status)) return "pending";
  if (status === "returned_for_modification") return "returned";
  return status as ApprovalStatusGroup;
}

export interface ApprovalsTrendPoint {
  key: string;
  submitted: number;
  approved: number;
  rejected: number;
}

export interface ApprovalsOperationRow {
  operationType: ApprovalOperationType;
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  avgHours: number | null;
}

export interface ApprovalsReport {
  total: number;
  byGroup: Record<ApprovalStatusGroup, number>;
  avgDecisionHours: number | null;
  medianDecisionHours: number | null;
  approvalRate: number | null;
  oldestPendingHours: number | null;
  activeRules: number;
  trendBucket: "day" | "month";
  trend: ApprovalsTrendPoint[];
  byOperation: ApprovalsOperationRow[];
  exceeding: ApprovalRequestRecord[];
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function avg(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((t, v) => t + v, 0) / values.length;
}

function localIsoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Requests submitted within [from, to] (inclusive local dates). */
export function requestsInPeriod(
  list: readonly ApprovalRequestRecord[],
  range?: { from: string; to: string },
): ApprovalRequestRecord[] {
  if (!range) return [...list];
  return list.filter((r) => {
    const d = localIsoDate(r.requestedAt);
    return d >= range.from && d <= range.to;
  });
}

export function buildApprovalsReport(
  list: readonly ApprovalRequestRecord[],
  ruleList: readonly ApprovalRuleRecord[],
  range?: { from: string; to: string },
  now: number = Date.now(),
): ApprovalsReport {
  const rows = requestsInPeriod(list, range);
  const byGroup: Record<ApprovalStatusGroup, number> = {
    pending: 0,
    approved: 0,
    rejected: 0,
    returned: 0,
    draft: 0,
    cancelled: 0,
  };
  for (const r of rows) byGroup[statusGroup(r.status)] += 1;
  const durations = rows.map(decisionHours).filter((v): v is number => v != null);
  const decided = byGroup.approved + byGroup.rejected;
  const waits = list.map((r) => waitingHours(r, now)).filter((v): v is number => v != null);

  // Trend buckets: daily for ranges up to ~2 months, monthly beyond.
  let bucket: "day" | "month" = "month";
  const keys: string[] = [];
  if (range) {
    const start = new Date(`${range.from}T00:00:00`);
    const end = new Date(`${range.to}T00:00:00`);
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    bucket = days <= 62 ? "day" : "month";
    const cur = new Date(start);
    while (cur <= end && keys.length < 400) {
      const k =
        bucket === "day"
          ? localIsoDate(cur.toISOString())
          : `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}`;
      if (!keys.includes(k)) keys.push(k);
      if (bucket === "day") cur.setDate(cur.getDate() + 1);
      else cur.setMonth(cur.getMonth() + 1, 1);
    }
  }
  const keyOf = (iso: string) => (bucket === "day" ? localIsoDate(iso) : localIsoDate(iso).slice(0, 7));
  const trendMap = new Map<string, ApprovalsTrendPoint>(
    keys.map((k) => [k, { key: k, submitted: 0, approved: 0, rejected: 0 }]),
  );
  const ensure = (k: string) => {
    if (!trendMap.has(k) && !range) trendMap.set(k, { key: k, submitted: 0, approved: 0, rejected: 0 });
    return trendMap.get(k);
  };
  for (const r of rows) {
    const p = ensure(keyOf(r.requestedAt));
    if (p) p.submitted += 1;
  }
  for (const r of list) {
    if (!r.decisionAt || (r.status !== "approved" && r.status !== "rejected")) continue;
    const p = ensure(keyOf(r.decisionAt));
    if (!p) continue;
    if (r.status === "approved") p.approved += 1;
    else p.rejected += 1;
  }

  const byOperation = APPROVAL_OPERATION_TYPES.map((op) => {
    const opRows = rows.filter((r) => r.operationType === op);
    return {
      operationType: op,
      total: opRows.length,
      pending: opRows.filter((r) => isAwaitingDecision(r.status)).length,
      approved: opRows.filter((r) => r.status === "approved").length,
      rejected: opRows.filter((r) => r.status === "rejected").length,
      avgHours: avg(opRows.map(decisionHours).filter((v): v is number => v != null)),
    };
  }).filter((r) => r.total > 0);

  const exceeding = rows
    .filter((r) => {
      const ex = thresholdExcessPct(r);
      return ex != null && ex >= 0 && r.status !== "draft";
    })
    .sort((a, b) => (thresholdExcessPct(b) ?? 0) - (thresholdExcessPct(a) ?? 0));

  return {
    total: rows.length,
    byGroup,
    avgDecisionHours: avg(durations),
    medianDecisionHours: median(durations),
    approvalRate: decided > 0 ? (byGroup.approved / decided) * 100 : null,
    oldestPendingHours: waits.length ? Math.max(...waits) : null,
    activeRules: ruleList.filter((r) => r.status === "active").length,
    trendBucket: bucket,
    trend: [...trendMap.values()].sort((a, b) => a.key.localeCompare(b.key)),
    byOperation,
    exceeding,
  };
}

export function __resetApprovalsStoreForTests(): void {
  rules = [];
  requests = [];
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    getBrowserLocalStorage()?.removeItem(RULES_KEY);
    getBrowserLocalStorage()?.removeItem(REQUESTS_KEY);
  }
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(RULES_KEY, reloadFromStorageForTransaction);
registerStorageReloader(REQUESTS_KEY, reloadFromStorageForTransaction);
