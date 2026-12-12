export type ImportShipmentStatus =
  | "draft"
  | "in_transit"
  | "arrived"
  | "cleared"
  | "closed"
  | "cancelled";

/**
 * Annex 02 TA2-CSM-02 default container tracking stages (in order).
 * Each stage maps onto one lifecycle `ImportShipmentStatus`
 * (`DEC-TA2-CSM-MAP`, see `src/lib/import-shipment-stages.ts`).
 */
export type ImportShipmentStage =
  | "at_factory"
  | "preparing"
  | "in_transit"
  | "at_port"
  | "in_customs"
  | "customs_cleared"
  | "arrived"
  | "received"
  | "closed";

/** Status timeline entry (Annex 02 TA2-CSM-02-02). */
export interface ImportShipmentStatusHistoryEntry {
  status: ImportShipmentStatus;
  at: string;
  note?: string;
  /** Tracking stage reached by this entry (when recorded). */
  stage?: ImportShipmentStage;
  /** Session user who made the change (frontend-local stamp). */
  actorNameEn?: string;
  actorNameAr?: string;
}

export interface ImportShipmentLine {
  itemId: string;
  quantity: number;
  /** Original goods value per unit — preserved after cost allocation. */
  unitCost: number;
  /**
   * Currency of `unitCost` / `allocatedUnitCost`. Landed cost is computed in USD,
   * so lines are USD by contract (AM-14). Converting an EGP PO price needs an
   * approved FX rule (CR-FX-MULTI-01); the form pre-fills catalog USD cost instead.
   */
  currency: "USD";
  /** Landed unit cost after import cost allocation (null until allocated). */
  allocatedUnitCost: number | null;
  weightKg: number;
}

export interface ImportShipmentContainerMeta {
  containerNumber: string;
  sealNumber: string;
  vesselName: string;
  billOfLading: string;
  /** Annex: شركة الشحن */
  shippingCompany: string;
  /** Annex: ميناء التحميل */
  loadingPort: string;
  /** Annex: ميناء الوصول */
  arrivalPort: string;
}

export interface ImportShipmentGrDraftRef {
  purchaseOrderId: string;
  warehouseId: string;
  lines: Array<{ itemId: string; quantity: number }>;
  notes: string;
  preparedAt: string;
}

export interface ImportShipmentRecord {
  id: string;
  number: string;
  supplierId: string;
  purchaseOrderId: string | null;
  status: ImportShipmentStatus;
  /** Append-only status changes when available; baseline synthesized in ops helpers. */
  statusHistory: ImportShipmentStatusHistoryEntry[];
  /**
   * Annex 02 tracking stage. Optional on legacy records — resolved from
   * `status` when missing or inconsistent (`resolveShipmentStage`).
   */
  stage?: ImportShipmentStage;
  /** Annex 6.2 — تاريخ الشحن (ship date). Distinct from expected arrival. */
  shipDate: string;
  expectedArrivalDate: string;
  actualArrivalDate: string;
  container: ImportShipmentContainerMeta;
  documentNotes: string;
  lines: ImportShipmentLine[];
  grDraftRef: ImportShipmentGrDraftRef | null;
  /** Set once when lines are posted to warehouse stock (idempotent). */
  stockPostedAt: string | null;
  stockPostedWarehouseId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImportShipmentFormValues {
  supplierId: string;
  purchaseOrderId: string;
  status: ImportShipmentStatus;
  /** Initial tracking stage on create (pre-arrival stages only). */
  stage?: ImportShipmentStage;
  /** Annex 6.2 ship date — optional on legacy drafts (normalize to ""). */
  shipDate?: string;
  expectedArrivalDate: string;
  actualArrivalDate: string;
  containerNumber: string;
  sealNumber: string;
  vesselName: string;
  billOfLading: string;
  /** Optional on older callers; normalize to "". */
  shippingCompany?: string;
  loadingPort?: string;
  arrivalPort?: string;
  documentNotes: string;
  lines: Array<{
    itemId: string;
    quantity: string;
    unitCost: string;
    weightKg: string;
  }>;
}