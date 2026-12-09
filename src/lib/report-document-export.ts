import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  buildTableDocumentModel,
} from "@/lib/build-document-models";
import type {
  DocumentExportModel,
  DocumentTableColumn,
  DocumentTableRow,
} from "@/lib/document-export-model";
import type { Locale } from "@/types/i18n";

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * Build a professional document model from a simple header + row matrix
 * (the shape most report workspaces already use for CSV).
 */
export function buildReportDocumentFromMatrix(input: {
  locale: Locale;
  title: string;
  subtitle?: string;
  fileStem: string;
  headers: string[];
  /** Each inner array aligns to headers. */
  matrix: Array<Array<string | number | null | undefined>>;
  meta?: Array<{ label: string; value: string }>;
}): DocumentExportModel | null {
  if (input.headers.length === 0) return null;
  const columns: DocumentTableColumn[] = input.headers.map((label, index) => ({
    key: `c${index}`,
    label,
    align: index === 0 ? "start" : "end",
  }));
  const rows: DocumentTableRow[] = input.matrix.map((cells) => {
    const record: DocumentTableRow["cells"] = {};
    columns.forEach((col, i) => {
      record[col.key] = cells[i] ?? "";
    });
    return { cells: record };
  });
  return buildTableDocumentModel({
    documentId: input.fileStem,
    title: input.title,
    subtitle: input.subtitle,
    kindLabel: input.locale === "ar" ? "تقرير" : "Report",
    locale: input.locale,
    meta: input.meta ?? [
      {
        label: input.locale === "ar" ? "تاريخ التصدير" : "Export date",
        value: todayIsoDate(),
      },
    ],
    columns,
    rows,
    fileStem: input.fileStem.startsWith("azzam-marine-")
      ? input.fileStem
      : `azzam-marine-${input.fileStem}`,
  });
}

/** Upgrade existing CSV builders into the branded PDF/Excel/Print model. */
export function buildReportDocumentFromCsv(input: {
  locale: Locale;
  title: string;
  csv: string;
  fileStem: string;
}): DocumentExportModel | null {
  const text = input.csv.replace(/^\uFEFF/, "").trim();
  if (!text) return null;
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return null;
  const headers = parseCsvLine(lines[0]!);
  const matrix = lines.slice(1).map((line) => parseCsvLine(line));
  return buildReportDocumentFromMatrix({
    locale: input.locale,
    title: input.title,
    fileStem: input.fileStem.replace(/\.csv$/i, ""),
    headers,
    matrix,
  });
}
