/** Browser-persisted settings types — prepared for future server sync. */

export type AnnexUserRole =
  | "admin"
  | "warehouse_manager"
  | "warehouse_employee"
  | "sales"
  | "accounts"
  | "purchasing"
  | "readonly";

export interface CompanySettingsRecord {
  nameEn: string;
  nameAr: string;
  addressEn: string;
  addressAr: string;
  phone: string;
  email: string;
  taxId: string;
  /** Static brand asset — do not upload/replace via UI. */
  logoPath: string;
  updatedAt: string;
}

export type DocumentNumberKind =
  | "purchase_order"
  | "goods_receipt"
  | "invoice"
  | "quotation"
  | "sales_return"
  | "shipment";

export interface DocumentSequenceConfig {
  kind: DocumentNumberKind;
  prefix: string;
  nextSequence: number;
  padLength: number;
}

export interface DocumentNumberingSettings {
  sequences: DocumentSequenceConfig[];
  updatedAt: string;
}

export type UserAccountStatus = "active" | "disabled";

export interface SettingsUserRecord {
  id: string;
  email: string;
  nameEn: string;
  nameAr: string;
  role: AnnexUserRole;
  status: UserAccountStatus;
  phone: string;
  /** Reserved for API user id after server sync. */
  serverUserId: string | null;
  /** When true, local edits await server reconciliation. */
  pendingServerSync: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SettingsUserFormValues {
  email: string;
  nameEn: string;
  nameAr: string;
  role: AnnexUserRole;
  status: UserAccountStatus;
  phone: string;
}

export interface HardwareIntegrationSettings {
  barcodeScannerModel: string;
  /** Annex §التكامل مع الأجهزة: Invoice Printer (OS printer name — printed via the browser dialog). */
  invoicePrinterName: string;
  /** Barcode / label printer host or name. */
  labelPrinterHost: string;
  scaleComPort: string;
  cashDrawerEnabled: boolean;
  notes: string;
  updatedAt: string;
}

export interface UserSyncMetadata {
  schemaVersion: 1;
  lastExportAt: string | null;
  serverBaseUrl: string | null;
}