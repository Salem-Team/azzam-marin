"use client";

/**
 * TA2-APW-* — Configurable approval rules and request records (browser-local).
 *
 * This module stores workflow state and UI-guided transitions only.
 * It does NOT provide tamper-proof authorization — users with devtools can
 * mutate localStorage. Server-enforced RBAC requires CR-AUTH-01 per Annex 02 §8.5.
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
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  ApprovalOperationType,
  ApprovalRequestRecord,
  ApprovalRequestStatus,
  ApprovalRuleFormValues,
  ApprovalRuleRecord,
  ApprovalRuleStatus,
} from "@/types/approval-workflow";

const RULES_KEY = "azzam-marine:approval-rules:v1";
const REQUESTS_KEY = "azzam-marine:approval-requests:v1";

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

function normalizeRule(raw: ApprovalRuleRecord): ApprovalRuleRecord {
  const status: ApprovalRuleStatus =
    raw.status === "inactive" ? "inactive" : "active";
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    conditionNote: raw.conditionNote?.trim() ?? "",
    requiredRoleEn: raw.requiredRoleEn?.trim() || "Manager",
    requiredRoleAr: raw.requiredRoleAr?.trim() || "مدير",
    threshold: raw.threshold ?? null,
    sequence: Number(raw.sequence) || 1,
    effectiveDate: raw.effectiveDate || todayIsoDate(),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
    status,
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
    return parsed.records.filter(isRequest);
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

export function useApprovalRules(): readonly ApprovalRuleRecord[] {
  return useSyncExternalStore(subscribe, () => rules, () => []);
}

export function useApprovalRequests(): readonly ApprovalRequestRecord[] {
  return useSyncExternalStore(subscribe, () => requests, () => []);
}

export function listApprovalRules(): readonly ApprovalRuleRecord[] {
  ensureHydrated();
  return rules;
}

export function listApprovalRequests(): readonly ApprovalRequestRecord[] {
  ensureHydrated();
  return requests;
}

export const EMPTY_APPROVAL_RULE_FORM: ApprovalRuleFormValues = {
  code: "",
  operationType: "discount_above_threshold",
  threshold: 10,
  conditionNote: "",
  requiredRoleEn: "Manager",
  requiredRoleAr: "مدير",
  sequence: 1,
  effectiveDate: todayIsoDate(),
  status: "active",
};

export function createApprovalRule(
  values: ApprovalRuleFormValues,
): ApprovalRuleRecord {
  ensureHydrated();
  const code = values.code.trim().toUpperCase();
  if (code && rules.some((r) => r.code === code)) throw new Error("duplicate-code");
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
  try {
    logClientActivity({
      entityType: "approval_rule",
      entityId: record.id,
      action: "create",
      summaryEn: `Created approval rule ${record.code} (${record.operationType})`,
      summaryAr: `إنشاء قاعدة موافقة ${record.code}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

export function updateApprovalRule(
  id: string,
  values: ApprovalRuleFormValues,
): ApprovalRuleRecord | undefined {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) return undefined;
  const stamp = nowIso();
  const next = normalizeRule({
    ...existing,
    ...values,
    code: values.code.trim().toUpperCase() || existing.code,
    updatedAt: stamp,
  });
  rules = rules.map((r) => (r.id === id ? next : r));
  saveJsonRecords(RULES_KEY, rules, normalizeRule);
  emit();
  try {
    logClientActivity({
      entityType: "approval_rule",
      entityId: next.id,
      action: "update",
      summaryEn: `Updated approval rule ${next.code}`,
      summaryAr: `تحديث قاعدة موافقة ${next.code}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

export function activeRulesForOperation(
  operationType: ApprovalOperationType,
  asOfDate?: string,
): ApprovalRuleRecord[] {
  const d = (asOfDate || todayIsoDate()).slice(0, 10);
  return listApprovalRules().filter(
    (r) =>
      r.status === "active" &&
      r.operationType === operationType &&
      r.effectiveDate <= d,
  );
}

/** Returns matching rules when proposed value exceeds thresholds (demo). */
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

export function createApprovalRequest(input: {
  ruleId?: string | null;
  operationType: ApprovalOperationType;
  entityType: string;
  entityId: string;
  originalValue: string;
  proposedValue: string;
  reason: string;
  relatedTransactionId?: string;
}): ApprovalRequestRecord {
  ensureHydrated();
  const actor = currentActivityActor();
  const record: ApprovalRequestRecord = {
    id: generatePrefixedId(
      "arq",
      requests.map((r) => r.id),
    ),
    ruleId: input.ruleId ?? null,
    operationType: input.operationType,
    entityType: input.entityType,
    entityId: input.entityId,
    status: "pending_approval",
    requesterUserId: actor.userId,
    requesterNameEn: actor.nameEn,
    requesterNameAr: actor.nameAr,
    originalValue: input.originalValue,
    proposedValue: input.proposedValue,
    reason: input.reason.trim(),
    requestedAt: nowIso(),
    relatedTransactionId: input.relatedTransactionId ?? null,
  };
  requests = [record, ...requests];
  saveRequests();
  emit();
  try {
    logClientActivity({
      entityType: "approval_request",
      entityId: record.id,
      action: "create",
      summaryEn: `Approval requested for ${input.operationType}`,
      summaryAr: `طلب موافقة لـ ${input.operationType}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

function transitionRequest(
  id: string,
  status: ApprovalRequestStatus,
  extra?: Partial<ApprovalRequestRecord>,
): ApprovalRequestRecord {
  const existing = requests.find((r) => r.id === id);
  if (!existing) throw new Error("not-found");
  if (existing.status === "cancelled" || existing.status === "approved") {
    throw new Error("invalid-transition");
  }
  const actor = currentActivityActor();
  const next: ApprovalRequestRecord = {
    ...existing,
    ...extra,
    status,
    approverUserId: actor.userId,
    approverNameEn: actor.nameEn,
    approverNameAr: actor.nameAr,
    decisionAt: nowIso(),
  };
  requests = requests.map((r) => (r.id === id ? next : r));
  saveRequests();
  emit();
  try {
    logClientActivity({
      entityType: "approval_request",
      entityId: next.id,
      action: status,
      summaryEn: `Approval request ${id} → ${status}`,
      summaryAr: `طلب موافقة ${id} ← ${status}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

export function approveRequest(id: string): ApprovalRequestRecord {
  return transitionRequest(id, "approved");
}

export function rejectRequest(
  id: string,
  rejectionReason: string,
): ApprovalRequestRecord {
  return transitionRequest(id, "rejected", {
    rejectionReason: rejectionReason.trim(),
  });
}

export function cancelApprovalRequest(id: string): ApprovalRequestRecord {
  const existing = requests.find((r) => r.id === id);
  if (!existing) throw new Error("not-found");
  const next: ApprovalRequestRecord = { ...existing, status: "cancelled" };
  requests = requests.map((r) => (r.id === id ? next : r));
  saveRequests();
  emit();
  return next;
}

export function listPendingApprovals(): ApprovalRequestRecord[] {
  return listApprovalRequests().filter((r) => r.status === "pending_approval");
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