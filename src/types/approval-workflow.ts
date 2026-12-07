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

export type ApprovalRequestStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "cancelled"
  | "returned_for_modification"
  | "resubmitted";

export interface ApprovalRuleRecord {
  id: string;
  code: string;
  operationType: ApprovalOperationType;
  /** Numeric threshold when applicable (e.g. discount % or amount) */
  threshold: number | null;
  conditionNote: string;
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
  requiredRoleEn: string;
  requiredRoleAr: string;
  sequence: number;
  effectiveDate: string;
  status: ApprovalRuleStatus;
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
}