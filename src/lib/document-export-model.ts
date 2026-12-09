import type { Locale } from "@/types/i18n";

/** One labeled field in the document header grid. */
export interface DocumentMetaField {
  label: string;
  value: string;
}

/** Tabular body used by PDF / Print / Excel. */
export interface DocumentTableColumn {
  key: string;
  label: string;
  align?: "start" | "end" | "center";
}

export interface DocumentTableRow {
  cells: Record<string, string | number | null | undefined>;
}

export interface DocumentExportModel {
  /** Stable id used in filenames (e.g. PI-2026-0001). */
  documentId: string;
  /** Large title on the print sheet. */
  title: string;
  /** Optional subtitle under the title. */
  subtitle?: string;
  /** Document kind badge (Invoice / Report / Quotation…). */
  kindLabel: string;
  /** Status text when relevant. */
  statusLabel?: string;
  locale: Locale;
  meta: DocumentMetaField[];
  columns: DocumentTableColumn[];
  rows: DocumentTableRow[];
  /** Footer totals (label + value). */
  totals?: DocumentMetaField[];
  notes?: string;
  /** Filename stem without extension. */
  fileStem: string;
}
