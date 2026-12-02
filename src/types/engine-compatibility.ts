/** Evidence-based engine ↔ spare compatibility — distinct from PO/purchase. */

export type EngineCompatibilityStatus =
  | "unverified"
  | "pending_review"
  | "verified"
  | "rejected"
  | "superseded";

export type EngineCompatibilityEvidenceType =
  | "manufacturer_catalog"
  | "oem_cross_reference"
  | "technical_document"
  | "approved_record"
  | "manual_verification"
  | "other";

export interface EngineCompatibilityLink {
  id: string;
  engineId: string;
  sparePartId: string;
  status: EngineCompatibilityStatus;
  evidenceType: EngineCompatibilityEvidenceType;
  evidenceRef: string;
  evidenceNotes: string;
  serialRangeNote: string;
  createdAt: string;
  updatedAt: string;
  verifiedAt: string | null;
  rejectedAt: string | null;
}

export interface EngineCompatibilityFormValues {
  engineId: string;
  sparePartId: string;
  evidenceType: EngineCompatibilityEvidenceType;
  evidenceRef: string;
  evidenceNotes: string;
  serialRangeNote: string;
}
