export type ImportCostChargeKind =
  | "freight"
  | "customs"
  | "insurance"
  | "other";

export type ImportCostAllocationMethod =
  | "value"
  | "quantity"
  | "weight"
  | "manual";

export interface ImportCostChargeLine {
  id: string;
  kind: ImportCostChargeKind;
  descriptionEn: string;
  descriptionAr: string;
  amount: number;
  /**
   * Optional per-charge method (annex §33).
   * When omitted, document `allocationMethod` is used.
   * Manual shares remain document-level only.
   */
  allocationMethod?: ImportCostAllocationMethod | null;
}

/** Manual share of total charges for a shipment line (absolute amount). */
export interface ImportCostManualShare {
  itemId: string;
  amount: number;
}

export interface ImportCostRecord {
  id: string;
  shipmentId: string;
  charges: ImportCostChargeLine[];
  allocationMethod: ImportCostAllocationMethod;
  /** Absolute charge shares when allocationMethod === "manual". */
  manualShares: ImportCostManualShare[];
  /** ISO timestamp when costs were allocated to shipment lines (idempotent guard). */
  allocatedAt: string | null;
  allocationTotalCharges: number;
  allocationTotalAllocated: number;
  /**
   * When set, approved allocation was applied to catalog landed-cost fields
   * (does not rewrite PO unit prices). Idempotent guard.
   */
  catalogCostAppliedAt: string | null;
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
  }>;
  /** Required when method is manual — amounts must sum to charge total. */
  manualShares?: Array<{ itemId: string; amount: string }>;
}

export interface ImportCostAllocationPreviewLine {
  itemId: string;
  quantity: number;
  unitCost: number;
  shareTotal: number;
  allocatedUnitCost: number;
}

export interface ImportCostAllocationPreview {
  shipmentId: string;
  method: ImportCostAllocationMethod;
  totalCharges: number;
  totalAllocated: number;
  lines: ImportCostAllocationPreviewLine[];
}