export type ImportShipmentStatus =
  | "draft"
  | "in_transit"
  | "arrived"
  | "cleared"
  | "closed"
  | "cancelled";

export interface ImportShipmentLine {
  itemId: string;
  quantity: number;
  /** Original goods value per unit — preserved after cost allocation. */
  unitCost: number;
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