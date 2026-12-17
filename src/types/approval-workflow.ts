/**
 * TA2-APW-* — Approval workflow (browser-local honesty).
 *
 * UI workflow and stored transitions only — not tamper-proof authorization.
 * Server-enforced RBAC requires CR-AUTH-01 (see TECHNICAL_ANNEX_02 §8.5).
 */

export type ApprovalRuleStatus = "active" | "inactive";

export type ApprovalOperationType =
  | "discount_above_threshold"
  | "purchase_invoice_above_threshold"
  | "selling_price_change"
  | "stock_adjustment"
  | "profit_distribution"
  | "fiscal_year_close"
  | "partner_withdrawal"
  | "other";

/** TA2-APW-02 — one status model shared by every operation. */
export type ApprovalRequestStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "cancelled"
  | "returned_for_modification"
  | "resubmitted";

/** Approval authority catalog (DEC-TA2-APW-OPS interim — demo personas). */
export type ApprovalRoleId =
  | "manager"
  | "finance_manager"
  | "owner"
  | "system_admin";

export interface ApprovalRuleRecord {
  id: string;
  code: string;
  operationType: ApprovalOperationType;
  /** Numeric threshold when applicable (e.g. discount % or amount) */
  threshold: number | null;
  conditionNote: string;
  /** Catalog role; legacy rules may only carry the free-text names. */
  requiredRoleId?: ApprovalRoleId | null;
  requiredRoleEn: string;
  requiredRoleAr: string;
  sequence: number;
  effectiveDate: string;
  status: ApprovalRuleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRuleFormValues {
  code: string;
  operationType: ApprovalOperationType;
  threshold: number | null;
  conditionNote: string;
  requiredRoleId?: ApprovalRoleId | null;
  requiredRoleEn: string;
  requiredRoleAr: string;
  sequence: number;
  effectiveDate: string;
  status: ApprovalRuleStatus;
}

export type ApprovalStepStatus =
  | "waiting"
  | "pending"
  | "approved"
  | "rejected"
  | "returned";

/** TA2-APW-01-05 — one step of a multi-step approval sequence. */
export interface ApprovalStep {
  sequence: number;
  ruleId: string | null;
  ruleCode: string | null;
  roleEn: string;
  roleAr: string;
  status: ApprovalStepStatus;
  deciderUserId?: string | null;
  deciderNameEn?: string | null;
  deciderNameAr?: string | null;
  decidedAt?: string | null;
  comment?: string | null;
}

export type ApprovalEventKind =
  | "created_draft"
  | "submitted"
  | "step_approved"
  | "approved"
  | "rejected"
  | "returned"
  | "resubmitted"
  | "cancelled"
  | "superseded";

/** TA2-APW-03 — append-only history entry (actor + precise ISO time). */
export interface ApprovalEvent {
  id: string;
  kind: ApprovalEventKind;
  at: string;
  actorUserId: string;
  actorNameEn: string;
  actorNameAr: string;
  actorRoleEn: string;
  actorRoleAr: string;
  stepSequence?: number | null;
  comment?: string | null;
  /** Proposed value at the time of the event (resubmission edits). */
  proposedValue?: string | null;
}

export interface ApprovalRequestRecord {
  id: string;
  ruleId: string | null;
  operationType: ApprovalOperationType;
  entityType: string;
  entityId: string;
  status: ApprovalRequestStatus;
  requesterUserId: string;
  requesterNameEn: string;
  requesterNameAr: string;
  originalValue: string;
  proposedValue: string;
  reason: string;
  requestedAt: string;
  approverUserId?: string | null;
  approverNameEn?: string | null;
  approverNameAr?: string | null;
  decisionAt?: string | null;
  rejectionReason?: string | null;
  relatedTransactionId?: string | null;
  /** Comparable numeric value (EGP amount, %, qty) for threshold reports. */
  proposedNumeric?: number | null;
  /** Strictest matched threshold at request time. */
  thresholdNumeric?: number | null;
  /** Approval chain snapshot taken at submission. */
  steps?: ApprovalStep[];
  history?: ApprovalEvent[];
  /** Comment of the last return-for-modification. */
  returnComment?: string | null;
  updatedAt?: string;
}
