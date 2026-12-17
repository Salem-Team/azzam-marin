"use client";

import { useRef, useState } from "react";
import { Download, FileUp } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { ta2 } from "@/i18n/annex02";
import {
  commitCatalogCsvPreview,
  getCatalogCsvTemplate,
  previewCatalogCsv,
  validateCatalogCsvFileMeta,
  type CatalogCsvPreview,
  type CatalogDuplicatePolicy,
} from "@/lib/catalog-excel-import";
import { listItems, useItems } from "@/lib/items-store";
import type { Locale } from "@/types/i18n";

interface CatalogImportDialogProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onImported: (summary: {
    created: number;
    updated: number;
    skipped: number;
    failed: number;
  }) => void;
}

export function CatalogImportDialog({
  open,
  locale,
  onClose,
  onImported,
}: CatalogImportDialogProps) {
  useItems();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvText, setCsvText] = useState<string | null>(null);
  const [preview, setPreview] = useState<CatalogCsvPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  // DEC-TA2-XIE-DUP interim: the user must choose duplicate handling explicitly.
  const [policy, setPolicy] = useState<CatalogDuplicatePolicy | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  function reset() {
    setFileName(null);
    setCsvText(null);
    setPreview(null);
    setParseError(null);
    setConfirmed(false);
    setPolicy(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function downloadTemplate() {
    const blob = new Blob([getCatalogCsvTemplate()], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "azzam-marine-items-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onFile(file: File | null) {
    setParseError(null);
    setPreview(null);
    setConfirmed(false);
    if (!file) return;
    const meta = validateCatalogCsvFileMeta(file);
    if (meta) {
      setParseError(meta.message);
      setFileName(file.name);
      return;
    }
    setFileName(file.name);
    try {
      const text = await file.text();
      setCsvText(text);
      setPreview(policy ? previewCatalogCsv(text, locale, policy, listItems) : null);
    } catch {
      setParseError("Could not parse CSV.");
    }
  }

  function choosePolicy(next: CatalogDuplicatePolicy) {
    setPolicy(next);
    setConfirmed(false);
    // Use the clicked value — state is not updated until the next render.
    if (csvText) setPreview(previewCatalogCsv(csvText, locale, next, listItems));
  }

  function handleCommit() {
    if (!preview || !csvText || !policy || !confirmed || busy) return;
    setBusy(true);
    try {
      const fresh = previewCatalogCsv(csvText, locale, policy, listItems);
      const result = commitCatalogCsvPreview(fresh);
      onImported(result);
      onClose();
      reset();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        if (!busy) {
          onClose();
          reset();
        }
      }}
      title={ta2(locale, "annex02.import.title")}
      size="lg"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3.5 text-[12.5px] font-semibold"
            onClick={() => {
              onClose();
              reset();
            }}
          >
            Close
          </button>
          <button
            type="button"
            disabled={!preview || !policy || !confirmed || busy}
            className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
            onClick={handleCommit}
          >
            {ta2(locale, "annex02.import.commit")}
          </button>
        </div>
      }
    >
      <p className="text-[12px] text-[var(--am-text-secondary)]">
        {ta2(locale, "annex02.import.scaleNote")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
          onClick={downloadTemplate}
        >
          <Download className="size-3.5" aria-hidden />
          {ta2(locale, "annex02.import.template")}
        </button>
        <label className="am-focus-ring inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold">
          <FileUp className="size-3.5" aria-hidden />
          Choose CSV
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      <div className="mt-3">
        <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">
          {ta2(locale, "annex02.import.duplicatePolicy")}
        </span>
        <div className="mt-1 flex flex-wrap gap-2">
          {(
            [
              ["skip", "annex02.import.policy.skip"],
              ["update", "annex02.import.policy.update"],
              ["reject", "annex02.import.policy.reject"],
            ] as const
          ).map(([value, labelKey]) => (
            <button
              key={value}
              type="button"
              className={`am-focus-ring rounded-[var(--am-radius-md)] border px-2.5 py-1.5 text-[12px] font-semibold ${
                policy === value
                  ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,transparent)]"
                  : "border-[var(--am-border-default)]"
              }`}
              aria-pressed={policy === value}
              onClick={() => choosePolicy(value)}
            >
              {ta2(locale, labelKey)}
            </button>
          ))}
        </div>
        {csvText && !policy ? (
          <p className="mt-1.5 text-[12px] font-semibold text-[var(--am-warning-600)]">
            {ta2(locale, "annex02.import.choosePolicy")}
          </p>
        ) : null}
      </div>

      {fileName ? (
        <p className="mt-2 text-[12px] text-[var(--am-text-secondary)]">{fileName}</p>
      ) : null}
      {parseError ? (
        <p className="mt-2 text-[12px] text-[var(--am-danger-600)]">{parseError}</p>
      ) : null}

      {preview ? (
        <div className="mt-4 space-y-2">
          <p className="text-[12.5px] font-semibold">
            {ta2(locale, "annex02.import.preview")}: {preview.creates} create ·{" "}
            {preview.updates} update · {preview.skips} skip · {preview.rejects}{" "}
            reject
          </p>
          <div className="max-h-48 overflow-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
            <table className="w-full text-start text-[11.5px]">
              <thead className="am-table-head sticky top-0">
                <tr>
                  <th className="px-2 py-1">Line</th>
                  <th className="px-2 py-1">Code</th>
                  <th className="px-2 py-1">Action</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 80).map((row) => (
                  <tr key={row.line} className="border-t border-[var(--am-border-default)]">
                    <td className="px-2 py-1">{row.line}</td>
                    <td className="px-2 py-1">{row.itemCode}</td>
                    <td className="px-2 py-1">{row.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="flex items-start gap-2 text-[12px]">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {ta2(locale, "annex02.import.confirm")}
          </label>
        </div>
      ) : null}
    </ModalDialog>
  );
}