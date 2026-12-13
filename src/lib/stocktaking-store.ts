"use client";

/**
 * Stocktaking sessions — browser-local persistence.
 * Baseline qty is ledger-only (never catalog-demo).
 * Posting uses inventory-stock-store receive/issue with operationId.
 * Post-snapshot movements are reconciled before adjustment qty is computed.
 */

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import {
  findMovementByOperationId,
  getStockQty,
  issueStock,
  listStockBalances,
  listStockMovements,
  receiveStock,
  StockError,
} from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  effectivePhysicalQty,
  reconcileSnapshotToLive,
} from "@/lib/stocktaking-reconcile";
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  CreateStocktakingInput,
  StocktakingApplyProgress,
  StocktakingBaselineSource,
  StocktakingKind,
  StocktakingLine,
  StocktakingLineApplyStatus,
  StocktakingLineCountStatus,
  StocktakingScopeMode,
  StocktakingSession,
  StocktakingStatus,
} from "@/types/stocktaking";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:stocktaking:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let sessions: readonly StocktakingSession[] = [];
let hydrated = false;
let hydrateScheduled = false;
let lastPersistError: string | null = null;
/** Create-idempotency map: operationId → session id */
const createOps = new Map<string, string>();

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

export class StocktakingError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "StocktakingError";
  }
}

function isKind(v: unknown): v is StocktakingKind {
  return v === "periodic" || v === "surprise";
}

function isStatus(v: unknown): v is StocktakingStatus {
  return (
    v === "draft" ||
    v === "in_progress" ||
    v === "counting_completed" ||
    v === "submitted" ||
    v === "approved" ||
    v === "applying" ||
    v === "applied" ||
    v === "cancelled" ||
    v === "failed"
  );
}

function isScope(v: unknown): v is StocktakingScopeMode {
  return v === "ledger_all" || v === "selected";
}

function isBaseline(v: unknown): v is StocktakingBaselineSource {
  return v === "ledger" || v === "unavailable";
}

function isApplyStatus(v: unknown): v is StocktakingLineApplyStatus {
  return (
    v === "pending" ||
    v === "applied" ||
    v === "skipped" ||
    v === "failed"
  );
}

function isCountStatus(v: unknown): v is StocktakingLineCountStatus {
  return (
    v === "not_counted" ||
    v === "counted" ||
    v === "recount_required" ||
    v === "under_review" ||
    v === "approved"
  );
}

function isLine(value: unknown): value is StocktakingLine {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<StocktakingLine>;
  return (
    typeof r.id === "string" &&
    typeof r.sessionId === "string" &&
    typeof r.itemId === "string" &&
    typeof r.itemCode === "string" &&
    isBaseline(r.baselineSource) &&
    isApplyStatus(r.applyStatus)
  );
}

function isSession(value: unknown): value is StocktakingSession {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<StocktakingSession>;
  return (
    typeof r.id === "string" &&
    typeof r.number === "string" &&
    isKind(r.kind) &&
    typeof r.warehouseId === "string" &&
    isStatus(r.status) &&
    isScope(r.scopeMode) &&
    Array.isArray(r.lines)
  );
}

function computeVariance(
  physicalQty: number | null,
  systemQty: number | null,
  baseline: StocktakingBaselineSource,
): number | null {
  if (physicalQty == null || systemQty == null || baseline !== "ledger") {
    return null;
  }
  return physicalQty - systemQty;
}

function lineEffectivePhysical(line: StocktakingLine): number | null {
  return effectivePhysicalQty(line);
}

function normalizeLine(raw: StocktakingLine): StocktakingLine {
  const systemQty =
    raw.systemQty == null || !Number.isFinite(raw.systemQty)
      ? null
      : raw.systemQty;
  const physicalQty =
    raw.physicalQty == null || !Number.isFinite(raw.physicalQty)
      ? null
      : raw.physicalQty;
  const originalPhysicalQty =
    raw.originalPhysicalQty == null || !Number.isFinite(raw.originalPhysicalQty)
      ? null
      : raw.originalPhysicalQty;
  const recountQty =
    raw.recountQty == null || !Number.isFinite(raw.recountQty)
      ? null
      : raw.recountQty;
  const effective = recountQty != null ? recountQty : physicalQty;
  let variance: number | null = null;
  if (
    effective != null &&
    systemQty != null &&
    raw.baselineSource === "ledger"
  ) {
    variance = effective - systemQty;
  }
  let countStatus: StocktakingLineCountStatus = isCountStatus(raw.countStatus)
    ? raw.countStatus
    : physicalQty == null
      ? "not_counted"
      : "counted";
  if (physicalQty == null && countStatus === "counted") {
    countStatus = "not_counted";
  }
  return {
    id: raw.id,
    sessionId: raw.sessionId,
    itemId: raw.itemId,
    itemCode: raw.itemCode,
    nameEn: raw.nameEn ?? "",
    nameAr: raw.nameAr ?? "",
    partNumber: raw.partNumber ?? "",
    oemNumber: raw.oemNumber ?? "",
    unitOfMeasure: raw.unitOfMeasure ?? "",
    systemQty,
    baselineSource: isBaseline(raw.baselineSource)
      ? raw.baselineSource
      : "unavailable",
    physicalQty,
    originalPhysicalQty:
      originalPhysicalQty ?? (physicalQty != null ? physicalQty : null),
    recountQty,
    recountReason: raw.recountReason?.trim() ?? "",
    recountAt: raw.recountAt ?? null,
    reviewNote: raw.reviewNote?.trim() ?? "",
    countStatus,
    variance,
    countedAt: raw.countedAt ?? null,
    note: raw.note?.trim() ?? "",
    applyStatus: isApplyStatus(raw.applyStatus) ? raw.applyStatus : "pending",
    applyOperationId: raw.applyOperationId ?? null,
    applyMovementId: raw.applyMovementId ?? null,
    applyError: raw.applyError ?? null,
    applyLiveQty:
      raw.applyLiveQty == null || !Number.isFinite(raw.applyLiveQty)
        ? null
        : raw.applyLiveQty,
    applyAdjustmentQty:
      raw.applyAdjustmentQty == null || !Number.isFinite(raw.applyAdjustmentQty)
        ? null
        : raw.applyAdjustmentQty,
  };
}

function normalizeSession(raw: StocktakingSession): StocktakingSession {
  return {
    id: raw.id,
    number: raw.number,
    kind: raw.kind,
    warehouseId: raw.warehouseId,
    status: isStatus(raw.status) ? raw.status : "draft",
    scopeMode: isScope(raw.scopeMode) ? raw.scopeMode : "ledger_all",
    scopeCategories: Array.isArray(raw.scopeCategories)
      ? raw.scopeCategories.filter((c) => typeof c === "string")
      : [],
    scopeManufacturers: Array.isArray(raw.scopeManufacturers)
      ? raw.scopeManufacturers.filter((c) => typeof c === "string")
      : [],
    notes: raw.notes?.trim() ?? "",
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || raw.createdAt || nowIso(),
    createdByUserId: raw.createdByUserId || DEMO_SESSION_USER_ID,
    startedAt: raw.startedAt ?? null,
    countingCompletedAt: raw.countingCompletedAt ?? null,
    submittedAt: raw.submittedAt ?? null,
    approvedAt: raw.approvedAt ?? null,
    appliedAt: raw.appliedAt ?? null,
    cancelledAt: raw.cancelledAt ?? null,
    snapshotMovementIds: Array.isArray(raw.snapshotMovementIds)
      ? raw.snapshotMovementIds.filter((id) => typeof id === "string")
      : [],
    lines: (raw.lines ?? []).filter(isLine).map(normalizeLine),
    applyProgress: raw.applyProgress ?? null,
  };
}

function persist() {
  lastPersistError = saveJsonRecords(STORAGE_KEY, sessions, normalizeSession).ok
    ? null
    : "persist-failed";
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isSession, normalizeSession);
  sessions = stored ?? [];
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
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY: readonly StocktakingSession[] = [];

export function useStocktakingSessions(): readonly StocktakingSession[] {
  return useSyncExternalStore(subscribe, () => sessions, () => EMPTY);
}

export function useStocktakingHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

export function listStocktakingSessions(): readonly StocktakingSession[] {
  ensureHydrated();
  return sessions;
}

export function getStocktakingSession(
  id: string,
): StocktakingSession | undefined {
  ensureHydrated();
  return sessions.find((s) => s.id === id);
}

export function getLastStocktakingPersistError(): string | null {
  return lastPersistError;
}

function replaceSession(next: StocktakingSession): StocktakingSession {
  const previous = sessions;
  sessions = sessions.map((s) => (s.id === next.id ? next : s));
  persist();
  if (lastPersistError) {
    sessions = previous;
    emit();
    throw new StocktakingError(lastPersistError);
  }
  emit();
  return next;
}

function assertEditable(session: StocktakingSession) {
  if (
    session.status === "applied" ||
    session.status === "applying" ||
    session.status === "cancelled"
  ) {
    throw new StocktakingError("session-immutable");
  }
}

function logStk(
  session: StocktakingSession,
  action: string,
  summaryEn: string,
  summaryAr: string,
) {
  try {
    logClientActivity({
      entityType: "stocktaking",
      entityId: session.id,
      action,
      summaryEn,
      summaryAr,
    });
  } catch {
    /* activity must not abort CRUD */
  }
}

function buildLineSnapshot(
  sessionId: string,
  warehouseId: string,
  itemId: string,
  usedLineIds: string[],
): StocktakingLine | null {
  const item = getItemById(itemId);
  if (!item || item.status !== "active") return null;

  const balances = listStockBalances().filter(
    (b) => b.warehouseId === warehouseId && b.itemId === itemId,
  );
  const hasLedger = balances.length > 0;
  const systemQty = hasLedger ? getStockQty(warehouseId, itemId) : null;

  const existingIds = [
    ...sessions.flatMap((s) => s.lines.map((l) => l.id)),
    ...usedLineIds,
  ];
  const lineId = generatePrefixedId("stl", existingIds);
  usedLineIds.push(lineId);

  return normalizeLine({
    id: lineId,
    sessionId,
    itemId: item.id,
    itemCode: item.itemCode,
    nameEn: item.nameEn,
    nameAr: item.nameAr,
    partNumber: (item.partNumber ?? "").trim(),
    oemNumber: (item.oemNumber ?? "").trim(),
    unitOfMeasure: (item.unitOfMeasure ?? "").trim(),
    systemQty,
    baselineSource: hasLedger ? "ledger" : "unavailable",
    physicalQty: null,
    originalPhysicalQty: null,
    recountQty: null,
    recountReason: "",
    recountAt: null,
    reviewNote: "",
    countStatus: "not_counted",
    variance: null,
    countedAt: null,
    note: "",
    applyStatus: "pending",
    applyOperationId: null,
    applyMovementId: null,
    applyError: null,
    applyLiveQty: null,
    applyAdjustmentQty: null,
  });
}

function collectScopeItemIds(
  warehouseId: string,
  scopeMode: StocktakingScopeMode,
  itemIds?: readonly string[],
  categories?: readonly string[],
  manufacturers?: readonly string[],
): string[] {
  let ids: string[];
  if (scopeMode === "ledger_all") {
    const set = new Set<string>();
    for (const b of listStockBalances()) {
      if (b.warehouseId !== warehouseId) continue;
      const item = getItemById(b.itemId);
      if (item && item.status === "active") set.add(b.itemId);
    }
    ids = [...set];
  } else {
    const unique = [
      ...new Set((itemIds ?? []).map((id) => id.trim()).filter(Boolean)),
    ];
    if (unique.length === 0) throw new StocktakingError("empty-scope");
    ids = unique;
  }

  const cats = (categories ?? []).map((c) => c.trim()).filter(Boolean);
  const mans = (manufacturers ?? []).map((m) => m.trim()).filter(Boolean);
  if (cats.length > 0 || mans.length > 0) {
    ids = ids.filter((id) => {
      const item = getItemById(id);
      if (!item) return false;
      if (cats.length > 0 && !cats.includes(item.mainCategory)) return false;
      if (mans.length > 0 && !mans.includes(item.manufacturer)) return false;
      return true;
    });
  }

  return [...new Set(ids)].sort();
}

export function createStocktakingSession(
  input: CreateStocktakingInput,
): StocktakingSession {
  ensureHydrated();

  if (input.operationId?.trim()) {
    const existingId = createOps.get(input.operationId.trim());
    if (existingId) {
      const existing = sessions.find((s) => s.id === existingId);
      if (existing) return existing;
    }
  }

  if (!isKind(input.kind)) throw new StocktakingError("invalid-kind");
  const wh = getWarehouseById(input.warehouseId);
  if (!wh) throw new StocktakingError("warehouse-not-found");
  if (wh.status !== "active") throw new StocktakingError("inactive-warehouse");

  const scopeMode = input.scopeMode;
  if (!isScope(scopeMode)) throw new StocktakingError("invalid-scope");

  const itemIds = collectScopeItemIds(
    input.warehouseId,
    scopeMode,
    input.itemIds,
    input.categories,
    input.manufacturers,
  );

  const stamp = nowIso();
  const id = generatePrefixedId(
    "stk",
    sessions.map((s) => s.id),
  );
  const number = generatePrefixedId(
    "STK",
    sessions.map((s) => s.number),
  );

  const lines: StocktakingLine[] = [];
  const seen = new Set<string>();
  const usedLineIds: string[] = [];
  for (const itemId of itemIds) {
    if (seen.has(itemId)) continue;
    seen.add(itemId);
    const line = buildLineSnapshot(
      id,
      input.warehouseId,
      itemId,
      usedLineIds,
    );
    if (line) lines.push(line);
  }

  if (lines.length === 0) throw new StocktakingError("empty-scope");

  const snapshotMovementIds = listStockMovements()
    .filter((m) => m.warehouseId === input.warehouseId)
    .map((m) => m.id);

  const startCounting = input.startCounting !== false;
  const session = normalizeSession({
    id,
    number,
    kind: input.kind,
    warehouseId: input.warehouseId,
    status: startCounting ? "in_progress" : "draft",
    scopeMode,
    scopeCategories: (input.categories ?? [])
      .map((c) => c.trim())
      .filter(Boolean),
    scopeManufacturers: (input.manufacturers ?? [])
      .map((m) => m.trim())
      .filter(Boolean),
    notes: input.notes ?? "",
    createdAt: stamp,
    updatedAt: stamp,
    createdByUserId: DEMO_SESSION_USER_ID,
    startedAt: startCounting ? stamp : null,
    countingCompletedAt: null,
    submittedAt: null,
    approvedAt: null,
    appliedAt: null,
    cancelledAt: null,
    snapshotMovementIds,
    lines,
    applyProgress: null,
  });

  const previous = sessions;
  sessions = [session, ...sessions];
  persist();
  if (lastPersistError) {
    sessions = previous;
    emit();
    throw new StocktakingError(lastPersistError);
  }
  if (input.operationId?.trim()) {
    createOps.set(input.operationId.trim(), session.id);
  }
  emit();
  logStk(
    session,
    "create",
    `Created ${session.kind} stocktaking ${session.number}`,
    `إنشاء جرد ${session.kind} ${session.number}`,
  );
  if (startCounting) {
    logStk(
      session,
      "count_started",
      `Counting started for ${session.number}`,
      `بدء العد لـ ${session.number}`,
    );
  }
  return session;
}

export function startStocktakingSession(sessionId: string): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (session.status !== "draft") {
    throw new StocktakingError("invalid-transition");
  }
  const stamp = nowIso();
  const next = normalizeSession({
    ...session,
    status: "in_progress",
    startedAt: stamp,
    updatedAt: stamp,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "count_started",
    `Counting started for ${saved.number}`,
    `بدء العد لـ ${saved.number}`,
  );
  return saved;
}

export function setStocktakingLineCount(
  sessionId: string,
  lineId: string,
  physicalQty: number,
  note?: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  assertEditable(session);
  if (session.status !== "draft" && session.status !== "in_progress") {
    throw new StocktakingError("invalid-transition");
  }
  if (!Number.isFinite(physicalQty) || physicalQty < 0) {
    throw new StocktakingError("invalid-qty");
  }

  const stamp = nowIso();
  const lines = session.lines.map((line) => {
    if (line.id !== lineId) return line;
    const firstCount = line.originalPhysicalQty == null;
    return normalizeLine({
      ...line,
      physicalQty,
      originalPhysicalQty: firstCount
        ? physicalQty
        : line.originalPhysicalQty,
      variance: computeVariance(
        physicalQty,
        line.systemQty,
        line.baselineSource,
      ),
      countedAt: stamp,
      note: note ?? line.note,
      countStatus: "counted",
      applyStatus: "pending",
      applyError: null,
    });
  });

  if (!lines.some((l) => l.id === lineId)) {
    throw new StocktakingError("line-not-found");
  }

  const next = normalizeSession({
    ...session,
    status: session.status === "draft" ? "in_progress" : session.status,
    startedAt: session.startedAt ?? stamp,
    updatedAt: stamp,
    lines,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "count_updated",
    `Count updated on ${saved.number} line ${lineId}`,
    `تحديث العد في ${saved.number} بند ${lineId}`,
  );
  return saved;
}

export function clearStocktakingLineCount(
  sessionId: string,
  lineId: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  assertEditable(session);
  if (session.status !== "draft" && session.status !== "in_progress") {
    throw new StocktakingError("invalid-transition");
  }
  const lines = session.lines.map((line) => {
    if (line.id !== lineId) return line;
    return normalizeLine({
      ...line,
      physicalQty: null,
      originalPhysicalQty: null,
      recountQty: null,
      recountReason: "",
      recountAt: null,
      variance: null,
      countedAt: null,
      countStatus: "not_counted",
      applyStatus: "pending",
      applyError: null,
    });
  });
  return replaceSession(
    normalizeSession({
      ...session,
      updatedAt: nowIso(),
      lines,
    }),
  );
}

function assertAllLedgerCounted(session: StocktakingSession) {
  for (const line of session.lines) {
    if (line.baselineSource !== "ledger") continue;
    if (lineEffectivePhysical(line) == null) {
      throw new StocktakingError("uncounted-lines");
    }
  }
}

function assertNoUnresolvedRecounts(session: StocktakingSession) {
  for (const line of session.lines) {
    if (line.countStatus === "recount_required") {
      throw new StocktakingError("unresolved-recounts");
    }
  }
}

export function completeStocktakingCounting(
  sessionId: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (session.status !== "in_progress" && session.status !== "draft") {
    throw new StocktakingError("invalid-transition");
  }
  assertAllLedgerCounted(session);
  const stamp = nowIso();
  const lines = session.lines.map((line) => {
    if (line.baselineSource !== "ledger") return line;
    if (lineEffectivePhysical(line) == null) return line;
    return normalizeLine({
      ...line,
      countStatus:
        line.countStatus === "recount_required"
          ? line.countStatus
          : "under_review",
    });
  });
  const next = normalizeSession({
    ...session,
    status: "counting_completed",
    countingCompletedAt: stamp,
    startedAt: session.startedAt ?? stamp,
    updatedAt: stamp,
    lines,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "counting_completed",
    `Counting completed for ${saved.number}`,
    `اكتمل العد لـ ${saved.number}`,
  );
  return saved;
}

export function submitStocktakingSession(sessionId: string): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (
    session.status !== "in_progress" &&
    session.status !== "draft" &&
    session.status !== "counting_completed"
  ) {
    throw new StocktakingError("invalid-transition");
  }
  assertAllLedgerCounted(session);
  assertNoUnresolvedRecounts(session);
  const stamp = nowIso();
  const lines = session.lines.map((line) => {
    if (line.baselineSource !== "ledger") return line;
    if (lineEffectivePhysical(line) == null) return line;
    return normalizeLine({
      ...line,
      countStatus:
        line.countStatus === "recount_required"
          ? line.countStatus
          : "under_review",
    });
  });
  const next = normalizeSession({
    ...session,
    status: "submitted",
    countingCompletedAt: session.countingCompletedAt ?? stamp,
    submittedAt: stamp,
    updatedAt: stamp,
    lines,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "submit",
    `Submitted stocktaking ${session.number} for review`,
    `إرسال جرد ${session.number} للمراجعة`,
  );
  return saved;
}

/**
 * Request a recount while under review. Preserves originalPhysicalQty.
 * Frontend-local only — not multi-user task assignment.
 */
export function requestStocktakingRecount(
  sessionId: string,
  lineId: string,
  reason: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (
    session.status !== "submitted" &&
    session.status !== "counting_completed"
  ) {
    throw new StocktakingError("invalid-transition");
  }
  const trimmed = reason.trim();
  if (!trimmed) throw new StocktakingError("recount-reason-required");

  const target = session.lines.find((l) => l.id === lineId);
  if (!target) throw new StocktakingError("line-not-found");
  if (target.baselineSource !== "ledger") {
    throw new StocktakingError("invalid-line");
  }
  if (target.physicalQty == null && target.recountQty == null) {
    throw new StocktakingError("uncounted");
  }

  const lines = session.lines.map((line) => {
    if (line.id !== lineId) return line;
    return normalizeLine({
      ...line,
      originalPhysicalQty: line.originalPhysicalQty ?? line.physicalQty,
      recountQty: null,
      recountReason: trimmed,
      recountAt: null,
      countStatus: "recount_required",
    });
  });

  const stamp = nowIso();
  const next = normalizeSession({
    ...session,
    // Reopen counting workspace for recount while preserving review trail
    status: "in_progress",
    updatedAt: stamp,
    lines,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "recount_requested",
    `Recount requested on ${saved.number} line ${lineId}: ${trimmed}`,
    `طلب إعادة عد في ${saved.number} بند ${lineId}: ${trimmed}`,
  );
  return saved;
}

/**
 * Record recount quantity separately from the original count.
 */
export function completeStocktakingRecount(
  sessionId: string,
  lineId: string,
  recountQty: number,
  note?: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (session.status !== "in_progress" && session.status !== "draft") {
    throw new StocktakingError("invalid-transition");
  }
  if (!Number.isFinite(recountQty) || recountQty < 0) {
    throw new StocktakingError("invalid-qty");
  }

  const target = session.lines.find((l) => l.id === lineId);
  if (!target) throw new StocktakingError("line-not-found");
  if (target.countStatus !== "recount_required") {
    throw new StocktakingError("recount-not-required");
  }

  const stamp = nowIso();
  const lines = session.lines.map((line) => {
    if (line.id !== lineId) return line;
    return normalizeLine({
      ...line,
      recountQty,
      recountAt: stamp,
      note: note ?? line.note,
      variance: computeVariance(
        recountQty,
        line.systemQty,
        line.baselineSource,
      ),
      countStatus: "counted",
      countedAt: stamp,
    });
  });

  const next = normalizeSession({
    ...session,
    updatedAt: stamp,
    lines,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "recount_completed",
    `Recount completed on ${saved.number} line ${lineId}`,
    `اكتملت إعادة العد في ${saved.number} بند ${lineId}`,
  );
  return saved;
}

export function setStocktakingLineReviewNote(
  sessionId: string,
  lineId: string,
  reviewNote: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (
    session.status !== "submitted" &&
    session.status !== "counting_completed" &&
    session.status !== "approved"
  ) {
    throw new StocktakingError("invalid-transition");
  }
  const lines = session.lines.map((line) => {
    if (line.id !== lineId) return line;
    return normalizeLine({
      ...line,
      reviewNote,
    });
  });
  if (!lines.some((l) => l.id === lineId)) {
    throw new StocktakingError("line-not-found");
  }
  const saved = replaceSession(
    normalizeSession({
      ...session,
      updatedAt: nowIso(),
      lines,
    }),
  );
  logStk(saved, "review-note", `Review note on a count line of ${saved.number}`, `ملاحظة مراجعة على بند جرد في ${saved.number}`);
  return saved;
}

/**
 * Accept a verified line count during review (FE-local stamp).
 */
export function acceptStocktakingLineCount(
  sessionId: string,
  lineId: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (session.status !== "submitted" && session.status !== "counting_completed") {
    throw new StocktakingError("invalid-transition");
  }
  const lines = session.lines.map((line) => {
    if (line.id !== lineId) return line;
    if (line.countStatus === "recount_required") {
      throw new StocktakingError("unresolved-recounts");
    }
    if (lineEffectivePhysical(line) == null && line.baselineSource === "ledger") {
      throw new StocktakingError("uncounted");
    }
    return normalizeLine({
      ...line,
      countStatus: "approved",
    });
  });
  if (!lines.some((l) => l.id === lineId)) {
    throw new StocktakingError("line-not-found");
  }
  const saved = replaceSession(
    normalizeSession({
      ...session,
      updatedAt: nowIso(),
      lines,
    }),
  );
  logStk(
    saved,
    "line_accepted",
    `Accepted count on ${saved.number} line ${lineId}`,
    `قبول العد في ${saved.number} بند ${lineId}`,
  );
  return saved;
}

/**
 * Frontend-local approval only — not server RBAC.
 */
export function approveStocktakingSession(
  sessionId: string,
): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (session.status !== "submitted" && session.status !== "failed") {
    throw new StocktakingError("invalid-transition");
  }
  assertAllLedgerCounted(session);
  assertNoUnresolvedRecounts(session);
  const stamp = nowIso();
  const lines = session.lines.map((line) => {
    if (line.baselineSource !== "ledger") return line;
    if (lineEffectivePhysical(line) == null) return line;
    return normalizeLine({
      ...line,
      countStatus: "approved",
    });
  });
  const next = normalizeSession({
    ...session,
    status: "approved",
    approvedAt: stamp,
    updatedAt: stamp,
    applyProgress: null,
    lines,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "approve",
    `Approved stocktaking ${session.number} (frontend-local)`,
    `اعتماد جرد ${session.number} (محلي)`,
  );
  return saved;
}

export function cancelStocktakingSession(sessionId: string): StocktakingSession {
  ensureHydrated();
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) throw new StocktakingError("not-found");
  if (
    session.status === "applied" ||
    session.status === "applying" ||
    session.status === "cancelled"
  ) {
    throw new StocktakingError("invalid-transition");
  }
  const stamp = nowIso();
  const next = normalizeSession({
    ...session,
    status: "cancelled",
    cancelledAt: stamp,
    updatedAt: stamp,
  });
  const saved = replaceSession(next);
  logStk(
    saved,
    "cancel",
    `Cancelled stocktaking ${session.number}`,
    `إلغاء جرد ${session.number}`,
  );
  return saved;
}

function lineOperationId(sessionId: string, lineId: string): string {
  return `stk:${sessionId}:line:${lineId}`;
}

/**
 * Pre-flight checks before first apply from `approved`.
 * Resume from `failed` skips incomplete-count gate so already-applied lines remain.
 */
export function validateStocktakingReadyToApply(
  session: StocktakingSession,
): { ok: true } | { ok: false; code: string; detail?: string } {
  if (session.status !== "approved" && session.status !== "failed") {
    return { ok: false, code: "invalid-transition" };
  }
  const wh = getWarehouseById(session.warehouseId);
  if (!wh || wh.status !== "active") {
    return { ok: false, code: "inactive-warehouse" };
  }
  if (session.status === "approved") {
    for (const line of session.lines) {
      if (
        line.baselineSource === "ledger" &&
        lineEffectivePhysical(line) == null
      ) {
        return {
          ok: false,
          code: "incomplete-counts",
          detail: line.itemId,
        };
      }
      if (line.countStatus === "recount_required") {
        return { ok: false, code: "unresolved-recounts", detail: line.itemId };
      }
    }
  }
  return { ok: true };
}

/**
 * Apply approved variances via inventory-stock-store.
 * Adjustment qty = effective physical − live qty after snapshot reconciliation.
 * Idempotent per line via operationId. Not a DB transaction.
 */
export function applyStocktakingSession(
  sessionId: string,
): StocktakingSession {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    let session = sessions.find((s) => s.id === sessionId);
    if (!session) throw new StocktakingError("not-found");
  
    if (session.status === "applied") return session;
    if (session.status !== "approved" && session.status !== "failed") {
      throw new StocktakingError("invalid-transition");
    }
  
    const gate = validateStocktakingReadyToApply(session);
    if (!gate.ok) {
      throw new StocktakingError(gate.code);
    }
  
    const wh = getWarehouseById(session.warehouseId);
    if (!wh || wh.status !== "active") {
      throw new StocktakingError("inactive-warehouse");
    }
  
    const stamp = nowIso();
    session = replaceSession(
      normalizeSession({
        ...session,
        status: "applying",
        updatedAt: stamp,
      }),
    );
  
    let attempted = 0;
    let succeeded = 0;
    let failed = 0;
    let lastError: string | null = null;
    const lines = [...session.lines];
    const snapshotAt = session.startedAt ?? session.createdAt;
    const ignoreOps = new Set(
      lines
        .map((l) => l.applyOperationId)
        .filter((id): id is string => Boolean(id)),
    );
  
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]!;
      if (line.applyStatus === "applied" || line.applyStatus === "skipped") {
        succeeded += 1;
        continue;
      }
  
      if (line.baselineSource !== "ledger" || line.systemQty == null) {
        lines[i] = normalizeLine({
          ...line,
          applyStatus: "skipped",
          applyError: "unavailable-baseline",
        });
        succeeded += 1;
        continue;
      }
  
      const physical = lineEffectivePhysical(line);
      if (physical == null) {
        lines[i] = normalizeLine({
          ...line,
          applyStatus: "failed",
          applyError: "uncounted",
        });
        failed += 1;
        lastError = "uncounted";
        continue;
      }
  
      const opId = lineOperationId(session.id, line.id);
      attempted += 1;
  
      const liveQty = getStockQty(session.warehouseId, line.itemId);
      const recon = reconcileSnapshotToLive({
        warehouseId: session.warehouseId,
        itemId: line.itemId,
        snapshotQty: line.systemQty,
        snapshotAt,
        snapshotMovementIds: session.snapshotMovementIds,
        liveQty,
        ignoreOperationIds: ignoreOps,
      });
  
      if (!recon.ok) {
        lines[i] = normalizeLine({
          ...line,
          applyStatus: "failed",
          applyError: recon.reason ?? "stale-snapshot",
          applyOperationId: opId,
          applyLiveQty: liveQty,
        });
        failed += 1;
        lastError = recon.reason ?? "stale-snapshot";
        continue;
      }
  
      // Post the variance found at the count (physical − snapshot). The count is
      // taken as of the snapshot; movements since then were reconciled above and
      // stay in effect — bringing live stock to the count would undo later sales
      // (AM-32; client decision 2026-12-12: "variance at count").
      const adjustmentQty = Math.round((physical - line.systemQty) * 10000) / 10000;
      const displayVariance = physical - line.systemQty;
  
      if (adjustmentQty === 0) {
        lines[i] = normalizeLine({
          ...line,
          variance: displayVariance,
          applyStatus: "skipped",
          applyOperationId: opId,
          applyError: null,
          applyLiveQty: liveQty,
          applyAdjustmentQty: 0,
        });
        succeeded += 1;
        continue;
      }
  
      try {
        const existing = findMovementByOperationId(opId);
        if (existing) {
          lines[i] = normalizeLine({
            ...line,
            variance: displayVariance,
            applyStatus: "applied",
            applyOperationId: opId,
            applyMovementId: existing.id,
            applyError: null,
            applyLiveQty: liveQty,
            applyAdjustmentQty: adjustmentQty,
          });
          succeeded += 1;
          continue;
        }
  
        const signed =
          adjustmentQty > 0
            ? `diff=+${adjustmentQty}`
            : `diff=${adjustmentQty}`;
        const reason = `Stocktaking ${session.number} line=${line.id} ${signed}`;
        if (adjustmentQty > 0) {
          const mov = receiveStock({
            warehouseId: session.warehouseId,
            itemId: line.itemId,
            qty: adjustmentQty,
            type: "adjustment",
            reason,
            referenceType: "stocktaking",
            referenceId: session.id,
            referenceLineId: line.id,
            operationId: opId,
          });
          lines[i] = normalizeLine({
            ...line,
            variance: displayVariance,
            applyStatus: "applied",
            applyOperationId: opId,
            applyMovementId: mov.id,
            applyError: null,
            applyLiveQty: liveQty,
            applyAdjustmentQty: adjustmentQty,
          });
        } else {
          const mov = issueStock({
            warehouseId: session.warehouseId,
            itemId: line.itemId,
            qty: Math.abs(adjustmentQty),
            type: "adjustment",
            reason,
            referenceType: "stocktaking",
            referenceId: session.id,
            referenceLineId: line.id,
            operationId: opId,
            allowNegative: false,
          });
          lines[i] = normalizeLine({
            ...line,
            variance: displayVariance,
            applyStatus: "applied",
            applyOperationId: opId,
            applyMovementId: mov.id,
            applyError: null,
            applyLiveQty: liveQty,
            applyAdjustmentQty: adjustmentQty,
          });
        }
        succeeded += 1;
      } catch (err) {
        const code =
          err instanceof StockError
            ? err.code
            : err instanceof Error
              ? err.message
              : "apply-failed";
        lines[i] = normalizeLine({
          ...line,
          variance: displayVariance,
          applyStatus: "failed",
          applyOperationId: opId,
          applyError: code,
          applyLiveQty: liveQty,
          applyAdjustmentQty: adjustmentQty,
        });
        failed += 1;
        lastError = code;
      }
    }
  
    const progress: StocktakingApplyProgress = {
      attempted,
      succeeded,
      failed,
      lastError,
    };
  
    const allDone = lines.every(
      (l) => l.applyStatus === "applied" || l.applyStatus === "skipped",
    );
  
    const doneStamp = nowIso();
    const final = normalizeSession({
      ...session,
      lines,
      applyProgress: progress,
      status: allDone ? "applied" : "failed",
      appliedAt: allDone ? doneStamp : session.appliedAt,
      updatedAt: doneStamp,
    });
    const saved = replaceSession(final);
    logStk(
      saved,
      allDone ? "apply" : "apply_failed",
      allDone
        ? `Posted stocktaking ${session.number}`
        : `Stocktaking ${session.number} apply incomplete (${failed} failed)`,
      allDone
        ? `ترحيل جرد ${session.number}`
        : `تطبيق جرد ${session.number} غير مكتمل (${failed} فشل)`,
    );
    return saved;
  });
}

export function summarizeStocktaking(session: StocktakingSession): {
  total: number;
  counted: number;
  uncounted: number;
  matching: number;
  shortageLines: number;
  surplusLines: number;
  shortageQty: number;
  surplusQty: number;
  unavailable: number;
  recountRequired: number;
  postedAdjustments: number;
  completionPct: number;
} {
  let counted = 0;
  let uncounted = 0;
  let matching = 0;
  let shortageLines = 0;
  let surplusLines = 0;
  let shortageQty = 0;
  let surplusQty = 0;
  let unavailable = 0;
  let recountRequired = 0;
  let postedAdjustments = 0;
  let ledgerTotal = 0;
  let ledgerCounted = 0;
  for (const line of session.lines) {
    if (line.baselineSource === "unavailable") unavailable += 1;
    if (line.countStatus === "recount_required") recountRequired += 1;
    if (line.applyStatus === "applied") postedAdjustments += 1;
    if (line.baselineSource === "ledger") {
      ledgerTotal += 1;
      if (lineEffectivePhysical(line) != null) ledgerCounted += 1;
    }
    const physical = lineEffectivePhysical(line);
    if (physical == null) {
      uncounted += 1;
      continue;
    }
    counted += 1;
    if (line.variance == null) continue;
    if (line.variance === 0) matching += 1;
    else if (line.variance < 0) {
      shortageLines += 1;
      shortageQty += Math.abs(line.variance);
    } else {
      surplusLines += 1;
      surplusQty += line.variance;
    }
  }
  const completionPct =
    ledgerTotal === 0 ? 100 : Math.round((ledgerCounted / ledgerTotal) * 100);
  return {
    total: session.lines.length,
    counted,
    uncounted,
    matching,
    shortageLines,
    surplusLines,
    shortageQty,
    surplusQty,
    unavailable,
    recountRequired,
    postedAdjustments,
    completionPct,
  };
}

/** Test helper — seeds active catalog/warehouse separately. */
export function __resetStocktakingStoreForTests(): void {
  sessions = [];
  createOps.clear();
  hydrated = true;
  hydrateScheduled = true;
  lastPersistError = null;
  if (canUseBrowserStorage()) {
    try {
      getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
