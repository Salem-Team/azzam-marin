/** Annex 02 Module 08 — item attachment document categories. */

export type ItemDocumentCategory =
  | "photo"
  | "pdf_catalogue"
  | "certificate"
  | "supplier_invoice";

/** Categories stored in `item-documents-store` (primary photo uses `item-images`). */
export type ItemAttachmentDocumentCategory = Exclude<
  ItemDocumentCategory,
  "photo"
>;

export interface ItemDocumentMeta {
  id: string;
  itemId: string;
  category: ItemAttachmentDocumentCategory;
  fileName: string;
  /** MIME type at upload */
  mimeType: string;
  sizeBytes: number;
  /** ISO-8601 UTC timestamp */
  uploadedAt: string;
  /** Session user id or display label at upload */
  uploadedBy: string;
  uploadedByNameEn?: string;
  uploadedByNameAr?: string;
}