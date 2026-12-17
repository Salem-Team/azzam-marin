/**
 * Import cost worksheet — Annex 01 §6.3 / §33, Annex 02 TA2-CSM-04.
 * Charge kinds cover §6.3 (freight, insurance, customs, administrative, other)
 * and the TA2-CSM-04 cost types (customs clearance, port charges, local transport).
 */
export type ImportCostChargeKind =
  | "freight"
  | "insurance"
  | "customs"
  | "clearance"
  | "port"
  | "local_transport"
  | "admin"
  | "other";

export type ImportCostAllocationMethod =
  | "value"
  | "quantity"
  | "weight"
  | "manual";

/** Currency a charge was invoiced in. Allocation always runs in USD. */
export type ImportCostChargeCurrency = "USD" | "EGP";

export interface ImportCostChargeLine {
  id: string;
  kind: ImportCostChargeKind;
  descriptionEn: string;
  descriptionAr: string;
  /** USD amount used for allocation. */
  amount: number;
  /**
   * Optional per-charge method (annex §33).
   * When omitted, document `allocationMethod` is used.
   * Manual shares remain document-level only.
   */
  allocationMethod?: ImportCostAllocationMethod | null;
  /** Invoice / receipt reference for the charge. */
  reference?: string;
  /** Original invoiced currency (defaults to USD). */
  currency?: ImportCostChargeCurrency;
  /** Amount in the original currency. */
  originalAmount?: number;
  /** EGP per 1 USD used to convert an EGP charge. */
  fxRate?: number | null;
}

/** Manual share of total charges for a shipment line (absolute amount). */
export interface ImportCostManualShare {
  itemId: string;
  amount: number;
}

/** Worksheet workflow — review before approval (annex §33). */
export type ImportCostStatus = "draft" | "pending_review" | "approved";

export type ImportCostEventKind =
  | "created"
  | "updated"
  | "submitted"
  | "returned"
  | "approved"
  | "catalog_applied";

/** Allocation record entry (annex §33 — keep a record of the allocation). */
export interface ImportCostEvent {
  id: string;
  kind: ImportCostEventKind;
  at: string;
  actorUserId: string;
  actorNameEn: string;
  actorNameAr: string;
  actorRoleEn: string;
  actorRoleAr: string;
  note?: string;
  totalCharges?: number;
  method?: ImportCostAllocationMethod;
}

export interface ImportCostRecord {
  id: string;
  shipmentId: string;
  charges: ImportCostChargeLine[];
  allocationMethod: ImportCostAllocationMethod;
  /** Absolute charge shares when allocationMethod === "manual". */
  manualShares: ImportCostManualShare[];
  notes?: string;
  /** Set when submitted for review; cleared on return or edit. */
  submittedAt?: string | null;
  /** Last reviewer note when returned for revision. */
  returnNote?: string | null;
  /** ISO timestamp when costs were allocated to shipment lines (idempotent guard). */
  allocatedAt: string | null;
  allocationTotalCharges: number;
  allocationTotalAllocated: number;
  /** Frozen allocation result at approval time. */
  allocationSnapshot?: ImportCostAllocationPreviewLine[] | null;
  /**
   * When set, approved allocation was applied to catalog landed-cost fields
   * (does not rewrite PO unit prices). Idempotent guard.
   */
  catalogCostAppliedAt: string | null;
  history?: ImportCostEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ImportCostFormValues {
  shipmentId: string;
  allocationMethod: ImportCostAllocationMethod;
  charges: Array<{
    kind: ImportCostChargeKind;
    descriptionEn: string;
    descriptionAr: string;
    amount: string;
    allocationMethod?: ImportCostAllocationMethod | "";
    reference?: string;
    currency?: ImportCostChargeCurrency;
    fxRate?: string;
  }>;
  /** Required when method is manual — amounts must sum to charge total. */
  manualShares?: Array<{ itemId: string; amount: string }>;
  notes?: string;
}

export interface ImportCostAllocationPreviewLine {
  itemId: string;
  quantity: number;
  unitCost: number;
  weightKg?: number;
  shareTotal: number;
  allocatedUnitCost: number;
  /** Share of each charge (by charge id). */
  chargeShares?: Record<string, number>;
}

export interface ImportCostAllocationPreview {
  shipmentId: string;
  method: ImportCostAllocationMethod;
  totalCharges: number;
  totalAllocated: number;
  lines: ImportCostAllocationPreviewLine[];
}
