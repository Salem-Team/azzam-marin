"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { tc, type CatalogKey } from "@/i18n/catalog";
import {
  activityActorDisplayName,
  activityTimestampIso,
  currentActivityActor,
} from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import {
  ITEM_DOC_ACCEPT_ATTR,
  ITEM_DOC_MAX_BYTES,
  addItemDocument,
  getItemDocumentBlob,
  listItemDocuments,
  removeItemDocument,
  validateItemDocumentFile,
  type ItemDocValidationError,
} from "@/lib/item-documents-store";
import { appendItemActivityEntry } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { useClientMounted } from "@/lib/use-client-mounted";
import type { Locale } from "@/types/i18n";
import type {
  ItemAttachmentDocumentCategory,
  ItemDocumentMeta,
} from "@/types/item-document";

const DOC_CATEGORIES: ItemAttachmentDocumentCategory[] = [
  "pdf_catalogue",
  "certificate",
  "supplier_invoice",
];

function categoryKey(
  category: ItemAttachmentDocumentCategory,
): CatalogKey {
  return `items.attachments.category.${category}` as CatalogKey;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) {
    return `${(n / 1024).toFixed(1)} KB`;
  }
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function docErrorKey(error: ItemDocValidationError): CatalogKey {
  switch (error) {
    case "too-large":
      return "items.attachments.error.docTooLarge";
    case "invalid-type":
    case "empty":
      return "items.attachments.error.docInvalidType";
    case "storage-unavailable":
    case "write-failed":
      return "items.attachments.error.storage";
  }
}

function uploadedByLabel(locale: Locale, meta: ItemDocumentMeta): string {
  if (meta.uploadedByNameEn || meta.uploadedByNameAr) {
    return activityActorDisplayName(locale, {
      nameEn: meta.uploadedByNameEn ?? meta.uploadedBy,
      nameAr: meta.uploadedByNameAr ?? meta.uploadedByNameEn ?? meta.uploadedBy,
    });
  }
  return meta.uploadedBy;
}

function logItemDocumentActivity(input: {
  itemId: string;
  action: "attach" | "remove";
  meta: ItemDocumentMeta;
  locale: Locale;
}) {
  const catEn = tc("en", categoryKey(input.meta.category));
  const catAr = tc("ar", categoryKey(input.meta.category));
  const file = input.meta.fileName;
  const isAttach = input.action === "attach";
  const summaryEn = isAttach
    ? `Attached ${catEn}: ${file}`
    : `Removed ${catEn}: ${file}`;
  const summaryAr = isAttach
    ? `إرفاق ${catAr}: ${file}`
    : `إزالة ${catAr}: ${file}`;

  appendItemActivityEntry(input.itemId, {
    action: "update",
    summaryEn,
    summaryAr,
  });

  logClientActivity({
    entityType: "item",
    entityId: input.itemId,
    action: isAttach ? "item.document.attach" : "item.document.remove",
    summaryEn,
    summaryAr,
    actor: currentActivityActor(),
    createdAt: isAttach ? input.meta.uploadedAt : activityTimestampIso(),
  });
}

type ItemDocumentsPanelProps = {
  itemId: string;
  locale: Locale;
  onToast: (message: string, tone?: "success" | "error") => void;
  /** When false, omit outer title (parent supplies CardHeader). */
  showTitle?: boolean;
};

export function ItemDocumentsPanel({
  itemId,
  locale,
  onToast,
  showTitle = true,
}: ItemDocumentsPanelProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useClientMounted();
  const [revision, setRevision] = useState(0);
  const [category, setCategory] =
    useState<ItemAttachmentDocumentCategory>("pdf_catalogue");
  const [filter, setFilter] = useState<ItemAttachmentDocumentCategory | "all">(
    "all",
  );
  const [busy, setBusy] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ItemDocumentMeta | null>(
    null,
  );

  const docs = useMemo(() => {
    void revision;
    if (!mounted) return [];
    return listItemDocuments(itemId);
  }, [itemId, revision, mounted]);

  const documentCategoryOptions = useMemo(
    () =>
      DOC_CATEGORIES.map((c) => ({
        id: c,
        label: tc(locale, categoryKey(c)),
      })),
    [locale],
  );

  const documentFilterOptions = useMemo(
    () => [
      { id: "all", label: tc(locale, "items.attachments.filterAll") },
      ...documentCategoryOptions,
    ],
    [documentCategoryOptions, locale],
  );

  const visible =
    filter === "all" ? docs : docs.filter((d) => d.category === filter);

  function refresh() {
    setRevision((n) => n + 1);
  }

  async function ingestFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0 || busy) return;
    setBusy(true);
    try {
      for (const file of list) {
        const pre = validateItemDocumentFile(file);
        if (!pre.ok) {
          onToast(tc(locale, docErrorKey(pre.error)), "error");
          continue;
        }
        const result = await addItemDocument({ itemId, file, category });
        if (!result.ok) {
          onToast(tc(locale, docErrorKey(result.error)), "error");
          continue;
        }
        logItemDocumentActivity({
          itemId,
          action: "attach",
          meta: result.meta,
          locale,
        });
        onToast(tc(locale, "items.attachments.docAdded"));
      }
      refresh();
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDownload(meta: ItemDocumentMeta) {
    const blob = await getItemDocumentBlob(meta.id);
    if (!blob) {
      onToast(tc(locale, "items.attachments.error.storage"), "error");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = meta.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handlePreview(meta: ItemDocumentMeta) {
    const blob = await getItemDocumentBlob(meta.id);
    if (!blob) {
      onToast(tc(locale, "items.attachments.error.storage"), "error");
      return;
    }
    const previewable =
      meta.mimeType.startsWith("image/") || meta.mimeType === "application/pdf";
    if (!previewable) {
      await handleDownload(meta);
      return;
    }
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function handleRemoveConfirmed() {
    if (!removeTarget || busy) return;
    setBusy(true);
    try {
      const result = await removeItemDocument(removeTarget.id);
      if (!result.ok) {
        onToast(tc(locale, "items.attachments.error.storage"), "error");
        return;
      }
      logItemDocumentActivity({
        itemId,
        action: "remove",
        meta: removeTarget,
        locale,
      });
      onToast(tc(locale, "items.attachments.docRemoved"));
      setRemoveTarget(null);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  const maxMb = (ITEM_DOC_MAX_BYTES / (1024 * 1024)).toFixed(0);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {showTitle ? (
        <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">
          {tc(locale, "items.attachments.title")}
        </p>
      ) : null}

      <p className="rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-blue-700)_22%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-100)_40%,var(--am-surface-raised))] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--am-text-secondary)]">
        {tc(locale, "items.attachments.browserStorageHonesty")}
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[10rem] flex-1 sm:flex-none">
          <span className="mb-1 block text-[12px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.attachments.categoryLabel")}
          </span>
          <SearchableEntitySelect
            label={tc(locale, "items.attachments.categoryLabel")}
            className="w-full"
            value={category}
            onChange={(id) =>
              setCategory(id as ItemAttachmentDocumentCategory)
            }
            options={documentCategoryOptions}
          />
        </div>
        <div className="min-w-[10rem] flex-1 sm:flex-none">
          <span className="mb-1 block text-[12px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.attachments.filterLabel")}
          </span>
          <SearchableEntitySelect
            label={tc(locale, "items.attachments.filterLabel")}
            className="w-full"
            value={filter}
            onChange={(id) =>
              setFilter(id as ItemAttachmentDocumentCategory | "all")
            }
            options={documentFilterOptions}
            placeholder={tc(locale, "items.attachments.filterAll")}
          />
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-[var(--am-radius-lg)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-6",
        )}
      >
        <Upload className="size-5 text-[var(--am-blue-700)]" aria-hidden />
        <p className="text-center text-[12.5px] font-medium text-[var(--am-text-primary)]">
          {tc(locale, "items.attachments.chooseDocument")}
        </p>
        <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
          PDF · PNG · JPG · WEBP · max {maxMb} MB
        </p>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="sr-only"
          // The visible button opens this picker; keep the hidden input out of tab order and the a11y tree.
          tabIndex={-1}
          aria-hidden
          accept={ITEM_DOC_ACCEPT_ATTR}
          multiple
          disabled={busy}
          onChange={(e) => {
            if (e.target.files) void ingestFiles(e.target.files);
          }}
        />
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-60"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <Upload className="size-3.5" aria-hidden />
          )}
          {busy
            ? tc(locale, "items.attachments.uploading")
            : tc(locale, "items.attachments.browseDocuments")}
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-[var(--am-radius-lg)] border border-dashed border-[var(--am-border-default)] px-4 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
          {tc(locale, "items.attachments.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)] rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
          {visible.map((meta) => (
            <li
              key={meta.id}
              className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:flex-nowrap"
            >
              <FileText
                className="size-4 shrink-0 text-[var(--am-blue-700)]"
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-[13px] font-semibold text-[var(--am-text-primary)]"
                  dir="ltr"
                  title={meta.fileName}
                >
                  {meta.fileName}
                </p>
                <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                  {tc(locale, categoryKey(meta.category))} · {meta.mimeType} ·{" "}
                  {formatBytes(meta.sizeBytes)}
                </p>
                <p
                  className="text-[11px] text-[var(--am-text-muted)]"
                  dir="ltr"
                >
                  {formatDateTime(meta.uploadedAt, locale)} ·{" "}
                  {tc(locale, "items.attachments.uploadedBy")}{" "}
                  {uploadedByLabel(locale, meta)}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1">
                <button
                  type="button"
                  className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2 text-[12px] font-semibold text-[var(--am-text-primary)] hover:bg-[var(--am-surface-page)]"
                  onClick={() => void handlePreview(meta)}
                  disabled={busy}
                >
                  <Eye className="size-3.5" aria-hidden />
                  {tc(locale, "items.attachments.preview")}
                </button>
                <button
                  type="button"
                  className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2 text-[12px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
                  onClick={() => void handleDownload(meta)}
                  disabled={busy}
                >
                  <Download className="size-3.5" aria-hidden />
                  {tc(locale, "items.attachments.download")}
                </button>
                <button
                  type="button"
                  className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[var(--am-radius-md)] px-2 text-[12px] font-semibold text-[var(--am-danger-600)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))]"
                  onClick={() => setRemoveTarget(meta)}
                  disabled={busy}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  {tc(locale, "items.attachments.removeDocument")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ModalDialog
        open={removeTarget != null}
        onClose={() => {
          if (!busy) setRemoveTarget(null);
        }}
        size="md"
        title={tc(locale, "items.attachments.confirmRemoveTitle")}
        footer={
          <>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
              onClick={() => setRemoveTarget(null)}
              disabled={busy}
            >
              {tc(locale, "items.form.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-danger-600)] px-3.5 text-[12.5px] font-semibold text-white disabled:opacity-60"
              onClick={() => void handleRemoveConfirmed()}
              disabled={busy}
            >
              {tc(locale, "items.attachments.confirmRemove")}
            </button>
          </>
        }
      >
        <div className="space-y-2">
          <p
            className="truncate text-[13px] font-semibold text-[var(--am-text-primary)]"
            dir="ltr"
          >
            {removeTarget?.fileName}
          </p>
          <p className="text-[13px] leading-relaxed text-[var(--am-text-secondary)]">
            {tc(locale, "items.attachments.confirmRemoveBody")}
          </p>
        </div>
      </ModalDialog>
    </div>
  );
}