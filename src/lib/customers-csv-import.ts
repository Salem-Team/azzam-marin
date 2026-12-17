/**
 * Customers CSV import — parse, validate and commit customer masters.
 * Accepts the template headers in English or Arabic (any column order).
 * Frontend-local: rows are written to the browser customers store.
 */

import { parseCsvText } from "@/lib/cross-reference-csv";
import { createCustomer, isCustomerCodeTaken } from "@/lib/customers-store";
import type { CustomerCountryCode, CustomerFormValues } from "@/types/customer";

export const CUSTOMER_COUNTRY_CODES: readonly CustomerCountryCode[] = [
  "EG",
  "AE",
  "SA",
  "US",
  "GB",
  "DE",
  "IT",
  "CN",
  "JP",
  "OTHER",
];

type Field = keyof Omit<CustomerFormValues, "status"> | "status";

/** Template columns in order, with accepted header aliases (EN + AR). */
export const CUSTOMER_CSV_COLUMNS: readonly { field: Field; en: string; ar: string; aliases?: string[] }[] = [
  { field: "code", en: "Code", ar: "الكود" },
  { field: "nameEn", en: "Name (EN)", ar: "الاسم (إنجليزي)", aliases: ["name en", "english name"] },
  { field: "nameAr", en: "Name (AR)", ar: "الاسم (عربي)", aliases: ["name ar", "arabic name"] },
  { field: "phone", en: "Phone", ar: "الهاتف" },
  { field: "whatsapp", en: "WhatsApp", ar: "واتساب" },
  { field: "email", en: "Email", ar: "البريد الإلكتروني", aliases: ["البريد"] },
  { field: "countryCode", en: "Country", ar: "الدولة" },
  { field: "taxId", en: "Tax ID", ar: "الرقم الضريبي" },
  { field: "addressEn", en: "Address (EN)", ar: "العنوان (إنجليزي)" },
  { field: "addressAr", en: "Address (AR)", ar: "العنوان (عربي)" },
  { field: "status", en: "Status", ar: "الحالة" },
  { field: "notes", en: "Notes", ar: "ملاحظات" },
];

function norm(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, " ");
}

export type CustomerImportIssue =
  | "missing-name"
  | "duplicate-code"
  | "duplicate-in-file"
  | "bad-email"
  | "bad-country";

export interface CustomerImportRow {
  /** 1-based CSV line (header = 1). */
  line: number;
  values: CustomerFormValues;
  issues: CustomerImportIssue[];
}

export interface CustomerImportPreview {
  ok: boolean;
  /** Header row could not be matched to name columns. */
  headerError: boolean;
  rows: CustomerImportRow[];
  validCount: number;
}

function parseStatus(raw: string): "active" | "inactive" {
  const v = norm(raw);
  return v === "inactive" || v === "غير نشط" || v === "موقوف" || v === "0" || v === "false"
    ? "inactive"
    : "active";
}

export function previewCustomersCsv(text: string): CustomerImportPreview {
  const table = parseCsvText(text);
  if (table.length === 0) return { ok: false, headerError: true, rows: [], validCount: 0 };
  const header = table[0]!.map(norm);
  const index = new Map<Field, number>();
  for (const col of CUSTOMER_CSV_COLUMNS) {
    const names = [col.en, col.ar, ...(col.aliases ?? [])].map(norm);
    const at = header.findIndex((h) => names.includes(h));
    if (at >= 0) index.set(col.field, at);
  }
  if (!index.has("nameEn") && !index.has("nameAr")) {
    return { ok: false, headerError: true, rows: [], validCount: 0 };
  }

  const seenCodes = new Set<string>();
  const rows: CustomerImportRow[] = [];
  table.slice(1).forEach((cells, i) => {
    const get = (f: Field) => {
      const at = index.get(f);
      return at == null ? "" : (cells[at] ?? "").trim();
    };
    const nameEn = get("nameEn");
    const nameAr = get("nameAr");
    const countryRaw = get("countryCode").toUpperCase();
    const values: CustomerFormValues = {
      code: get("code").toUpperCase(),
      // One language is enough — mirror it so the bilingual master stays complete.
      nameEn: nameEn || nameAr,
      nameAr: nameAr || nameEn,
      phone: get("phone"),
      whatsapp: get("whatsapp"),
      email: get("email"),
      countryCode: (CUSTOMER_COUNTRY_CODES as readonly string[]).includes(countryRaw)
        ? (countryRaw as CustomerCountryCode)
        : "EG",
      taxId: get("taxId"),
      addressEn: get("addressEn"),
      addressAr: get("addressAr"),
      notes: get("notes"),
      status: parseStatus(get("status")),
    };
    const issues: CustomerImportIssue[] = [];
    if (!values.nameEn && !values.nameAr) issues.push("missing-name");
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) issues.push("bad-email");
    if (countryRaw && !(CUSTOMER_COUNTRY_CODES as readonly string[]).includes(countryRaw)) issues.push("bad-country");
    if (values.code) {
      if (seenCodes.has(values.code)) issues.push("duplicate-in-file");
      else if (isCustomerCodeTaken(values.code)) issues.push("duplicate-code");
      seenCodes.add(values.code);
    }
    rows.push({ line: i + 2, values, issues });
  });

  const validCount = rows.filter((r) => r.issues.length === 0).length;
  return { ok: validCount > 0, headerError: false, rows, validCount };
}

/** Creates every valid row; rows with issues are skipped. */
export function commitCustomersImport(preview: CustomerImportPreview): { created: number; failed: number } {
  let created = 0;
  let failed = 0;
  for (const row of preview.rows) {
    if (row.issues.length > 0) continue;
    try {
      createCustomer(row.values);
      created += 1;
    } catch {
      failed += 1;
    }
  }
  return { created, failed };
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/** Blank template with one example row, headers in the UI language. */
export function customersCsvTemplate(locale: "en" | "ar"): string {
  const header = CUSTOMER_CSV_COLUMNS.map((c) => csvCell(locale === "ar" ? c.ar : c.en)).join(",");
  const example = [
    "",
    "Port Said Shipping",
    "بورسعيد للملاحة",
    "+20-66-000-0000",
    "",
    "",
    "EG",
    "",
    "Port Said",
    "بورسعيد",
    "active",
    "",
  ]
    .map(csvCell)
    .join(",");
  return `${header}\n${example}\n`;
}
