/** Stocktaking / physical inventory count — frontend domain types. */

export type StocktakingKind = "periodic" | "surprise";

/**
 * Session lifecycle (FE-local):
 * Draft → In Progress → Counting Completed → Under Review (submitted) →
 * Approved → Applying → Posted (applied).
 * Also: cancelled (before posted), failed (partial apply — resume).
 */
export type StocktakingStatus =
  | "draft"
  | "in_progress"
  | "counting_completed"
  | "submitted"
  | "approved"
  | "applying"
  | "applied"
  | "cancelled"
  | "failed";

/** How the system baseline for a line was obtained. Never catalog-demo. */
export type StocktakingBaselineSource = "ledger" | "unavailable";

export type StocktakingScopeMode = "ledger_all" | "selected";

export type StocktakingLineApplyStatus =
  | "pending"
  | "applied"
  | "skipped"
  | "failed";

/** Per-line counting / review status (independent of session status). */
export type StocktakingLineCountStatus =
  | "not_counted"
  | "counted"
  | "recount_required"
  | "under_review"
  | "approved";

export interface StocktakingLine {
  id: string;
  sessionId: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  partNumber: string;
  oemNumber: string;
  unitOfMeasure: string;
  /**
   * Snapshot qty from warehouse ledger at session create/start.
   * `null` when no ledger row exists (unavailable — not catalog-demo).
   * Never silently overwritten after snapshot.
   */
  systemQty: number | null;
  baselineSource: StocktakingBaselineSource;
  /** `null` until the counter records a physical quantity (0 is valid). Empty ≠ 0. */
  physicalQty: number | null;
  /**
   * First saved physical count — preserved when a recount is requested.
   * `null` until the first count is saved.
   */
  originalPhysicalQty: number | null;
  /** Separate recount quantity; does not erase originalPhysicalQty. */
  recountQty: number | null;
  recountReason: string;
  recountAt: string | null;
  reviewNote: string;
  countStatus: StocktakingLineCountStatus;
  /**
   * Variance vs snapshot using the effective count
   * (recountQty if set, else physicalQty) − systemQty.
   */
  variance: number | null;
  countedAt: string | null;
  note: string;
  applyStatus: StocktakingLineApplyStatus;
  applyOperationId: string | null;
  applyMovementId: string | null;
  applyError: string | null;
  /** Live qty observed at apply time (reconciled posting). */
  applyLiveQty: number | null;
  /** Posted adjustment qty (physical − live) when applied. */
  applyAdjustmentQty: number | null;
}

export interface StocktakingApplyProgress {
  attempted: number;
  succeeded: number;
  failed: number;
  lastError: string | null;
}

export interface StocktakingSession {
  id: string;
  number: string;
  kind: StocktakingKind;
  warehouseId: string;
  status: StocktakingStatus;
  scopeMode: StocktakingScopeMode;
  /** Optional scope filters applied at create (item catalog attributes). */
  scopeCategories: readonly string[];
  scopeManufacturers: readonly string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId: string;
  startedAt: string | null;
  countingCompletedAt: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  appliedAt: string | null;
  cancelledAt: string | null;
  /**
   * Movement IDs present in the warehouse ledger at snapshot time.
   * Post-snapshot reconciliation ignores these and uses only newer IDs
   * (avoids same-millisecond timestamp races).
   */
  snapshotMovementIds: readonly string[];
  lines: readonly StocktakingLine[];
  applyProgress: StocktakingApplyProgress | null;
}

export interface CreateStocktakingInput {
  kind: StocktakingKind;
  warehouseId: string;
  scopeMode: StocktakingScopeMode;
  /** Required when scopeMode is `selected`. */
  itemIds?: readonly string[];
  /** Optional category filter (mainCategory) applied after scope collection. */
  categories?: readonly string[];
  /** Optional manufacturer filter applied after scope collection. */
  manufacturers?: readonly string[];
  notes?: string;
  /**
   * When false, session stays `draft` (snapshot captured, counting not started).
   * Default true → `in_progress`.
   */
  startCounting?: boolean;
  /** Client idempotency key for create. */
  operationId?: string;
}
