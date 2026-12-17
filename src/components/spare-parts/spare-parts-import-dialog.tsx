"use client";

import { useRef, useState } from "react";
import { CircleAlert, Download, FileUp, Info } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { tsp, type SpareHubKey } from "@/i18n/spare-hub";
import { cn } from "@/lib/cn";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount } from "@/lib/format";
import { isItemCodeTaken, useItems } from "@/lib/items-store";
import {
  commitSpareCsvPreview,
  getSpareCsvTemplate,
  previewSpareCsv,
  validateSpareCsvFile,
  type SpareCsvAction,
  type SpareCsvCommitResult,
  type SpareCsvPreview,
  type SpareDuplicatePolicy,
} from "@/lib/spare-parts-csv-import";
import {
  createSparePart,
  spareToFormValues,
  updateSparePart,
  useSpareParts,
} from "@/lib/spare-parts-store";
import { getCountryLabel } from "@/lib/world-countries";
import type { Locale } from "@/types/i18n";

const ACTION_TONE: Record<SpareCsvAction, StatusTone> = {
  create: "approved",
  update: "inTransit",
  skip: "inventory",
  error: "out",
};

const ACTION_KEY: Record<SpareCsvAction, SpareHubKey> = {
  create: "sp.import.creates",
  update: "sp.import.updates",
  skip: "sp.import.skips",
  error: "sp.import.errors",
};

interface Props {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onImported: (result: SpareCsvCommitResult) => void;
}

/** TA2-XIE-02: template → validate → preview → confirm. */
export function SparePartsImportDialog({ open, locale, onClose, onImported }: Props) {
  const parts = useSpareParts();
  const items = useItems();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [policy, setPolicy] = useState<SpareDuplicatePolicy>("skip");
  const [fileError, setFileError] = useState<SpareCsvPreview["fileIssue"]>(null);

  const preview: SpareCsvPreview | null = text
    ? previewSpareCsv(text, locale, policy, {
        parts,
        itemsById: new Map(items.map((i) => [i.id, i] as const)),
        toFormValues: (p, it) => spareToFormValues(p, it, locale),
        isItemCodeTaken,
        countryLabel: (code) => getCountryLabel(code, locale),
      })
    : null;
  const issue = fileError ?? preview?.fileIssue ?? null;
  const writable = preview && !preview.fileIssue ? preview.creates + preview.updates : 0;

  function reset() {
    setText(null);
    setFileName("");
    setFileError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function close() {
    reset();
    onClose();
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    const bad = validateSpareCsvFile(file);
    if (bad) {
      setFileError(bad);
      setText(null);
      return;
    }
    setFileError(null);
    setText(await file.text());
  }

  function commit() {
    if (!preview || writable === 0) return;
    const result = commitSpareCsvPreview(preview, {
      create: (values) => createSparePart(values),
      update: (id, values) => updateSparePart(id, values),
    });
    reset();
    onImported(result);
  }

  const policyBtn = (p: SpareDuplicatePolicy) => (
    <button
      key={p}
      type="button"
      role="radio"
      aria-checked={policy === p}
      onClick={() => setPolicy(p)}
      className={cn(
        "am-focus-ring h-full rounded-[5px] px-2.5 text-[11.5px] font-bold am-transition-colors",
        policy === p
          ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
          : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
      )}
    >
      {tsp(locale, `sp.import.policy.${p}` as SpareHubKey)}
    </button>
  );

  return (
    <ModalDialog
      open={open}
      onClose={close}
      title={tsp(locale, "sp.import.title")}
      size="lg"
      footer={
        <>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
            {tsp(locale, "sp.import.cancel")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            disabled={writable === 0}
            onClick={commit}
          >
            <FileUp className="size-4" aria-hidden />
            {tsp(locale, "sp.import.confirm")}
            {writable > 0 ? ` (${formatCount(writable, locale)})` : ""}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
            onClick={() => downloadCsvFile(getSpareCsvTemplate(), "spare-parts-template.csv")}
          >
            <Download className="size-3.5" aria-hidden />
            {tsp(locale, "sp.import.template")}
          </button>
          <label className="am-btn am-btn--primary am-btn--sm am-focus-ring cursor-pointer">
            <FileUp className="size-3.5" aria-hidden />
            {tsp(locale, "sp.import.choose")}
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => void pick(e.target.files?.[0])}
            />
          </label>
          {fileName ? (
            <span className="min-w-0 truncate text-[12px] font-medium text-[var(--am-text-secondary)]" dir="ltr">
              {fileName}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[var(--am-text-secondary)]">
          <span>{tsp(locale, "sp.import.policy")}</span>
          <div
            role="radiogroup"
            aria-label={tsp(locale, "sp.import.policy")}
            className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
          >
            {(["skip", "update", "reject"] as const).map(policyBtn)}
          </div>
        </div>

        {issue ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-medium text-[var(--am-text-primary)]"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
            <span>
              {tsp(locale, `sp.import.err.${issue.code}` as SpareHubKey)}
              {issue.detail ? (
                <span dir="ltr" className="ms-1 font-bold">
                  {issue.detail}
                </span>
              ) : null}
            </span>
          </p>
        ) : null}

        {preview && !preview.fileIssue ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ["create", preview.creates],
                  ["update", preview.updates],
                  ["skip", preview.skips],
                  ["error", preview.errors],
                ] as const
              ).map(([action, count]) => (
                <div
                  key={action}
                  className="rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2"
                >
                  <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                    {tsp(locale, ACTION_KEY[action])}
                  </p>
                  <p
                    className={cn(
                      "text-[18px] font-extrabold tabular-nums",
                      action === "error" && count > 0
                        ? "text-[var(--am-danger-600)]"
                        : "text-[var(--am-text-primary)]",
                    )}
                  >
                    {formatCount(count, locale)}
                  </p>
                </div>
              ))}
            </div>

            <div className="max-h-[300px] overflow-auto rounded-[10px] border border-[var(--am-border-default)]">
              <table className="am-table w-full min-w-[520px] text-[12px]">
                <thead className="sticky top-0 bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                  <tr>
                    <th className="px-2.5 py-2 text-start text-[11px] font-bold text-[var(--am-text-secondary)]">
                      {tsp(locale, "sp.import.line")}
                    </th>
                    <th className="px-2.5 py-2 text-start text-[11px] font-bold text-[var(--am-text-secondary)]">
                      {tsp(locale, "sp.export.pn")}
                    </th>
                    <th className="px-2.5 py-2 text-start text-[11px] font-bold text-[var(--am-text-secondary)]">
                      {tsp(locale, "sp.export.name")}
                    </th>
                    <th className="px-2.5 py-2 text-start text-[11px] font-bold text-[var(--am-text-secondary)]">
                      {tsp(locale, "sp.import.result")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.line} className="border-t border-[var(--am-border-default)] align-top">
                      <td className="px-2.5 py-2 tabular-nums text-[var(--am-text-muted)]">{row.line}</td>
                      <td className="px-2.5 py-2 font-semibold" dir="ltr">
                        {row.partNumber || "—"}
                      </td>
                      <td className="px-2.5 py-2">{(locale === "ar" ? row.nameAr : row.nameEn) || "—"}</td>
                      <td className="px-2.5 py-2">
                        <StatusBadge label={tsp(locale, ACTION_KEY[row.action])} tone={ACTION_TONE[row.action]} />
                        {row.issues.map((iss, i) => (
                          <p key={i} className="mt-1 text-[11px] text-[var(--am-danger-600)]">
                            {tsp(locale, `sp.import.err.${iss.code}` as SpareHubKey)}
                            {iss.fields ? (
                              <span dir="ltr" className="ms-1">
                                {iss.fields.join(", ")}
                              </span>
                            ) : null}
                          </p>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--am-text-muted)]">
          <Info className="size-3.5 shrink-0" aria-hidden />
          {tsp(locale, "sp.import.storage")}
        </p>
      </div>
    </ModalDialog>
  );
}
