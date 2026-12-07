"use client";

import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts } from "@/i18n/settings";
import { to } from "@/i18n/ops";
import {
  formatDocumentPreview,
  updateDocumentNumbering,
  useDocumentNumbering,
} from "@/lib/settings/document-numbering-store";
import type { DocumentNumberKind, DocumentSequenceConfig } from "@/types/settings";
import { useLocale } from "@/providers/locale-provider";

const KIND_LABEL: Record<DocumentNumberKind, Parameters<typeof ts>[1]> = {
  purchase_order: "set.doc.kind.po",
  goods_receipt: "set.doc.kind.gr",
  invoice: "set.doc.kind.invoice",
  quotation: "set.doc.kind.quotation",
  sales_return: "set.doc.kind.return",
  shipment: "set.doc.kind.shipment",
};

function DocumentNumberingInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const numbering = useDocumentNumbering();
  // null = follow store (avoids locking SSR snapshot into useState).
  const [draft, setDraft] = useState<DocumentSequenceConfig[] | null>(null);
  const rows = draft ?? numbering.sequences.map((s) => ({ ...s }));
  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function patchRow(kind: DocumentNumberKind, patch: Partial<DocumentSequenceConfig>) {
    setDraft((prev) => {
      const base = prev ?? numbering.sequences.map((s) => ({ ...s }));
      return base.map((r) => (r.kind === kind ? { ...r, ...patch } : r));
    });
  }

  function save() {
    const toSave = draft ?? numbering.sequences.map((s) => ({ ...s }));
    if (!toSave.length) return;
    updateDocumentNumbering(toSave);
    setDraft(null);
    toast.push(ts(locale, "set.doc.saved"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ts(locale, "set.doc.title")}</h1>
        <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.doc.hint")}
        </p>
      </div>
      <PageSurface fill={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[640px] text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--am-border-default)] text-[var(--am-text-secondary)]">
                <th className="px-3 py-2 text-start font-semibold"> </th>
                <th className="px-3 py-2 text-start font-semibold">
                  {ts(locale, "set.doc.prefix")}
                </th>
                <th className="px-3 py-2 text-start font-semibold">
                  {ts(locale, "set.doc.next")}
                </th>
                <th className="px-3 py-2 text-start font-semibold">
                  {ts(locale, "set.doc.pad")}
                </th>
                <th className="px-3 py-2 text-start font-semibold">
                  {ts(locale, "set.doc.preview")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.kind}
                  className="border-b border-[var(--am-border-subtle)]"
                >
                  <td className="px-3 py-2 font-medium">
                    {ts(locale, KIND_LABEL[row.kind])}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className={inputClass}
                      value={row.prefix}
                      onChange={(e) =>
                        patchRow(row.kind, { prefix: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={1}
                      className={inputClass}
                      value={row.nextSequence}
                      onChange={(e) =>
                        patchRow(row.kind, {
                          nextSequence: Number(e.target.value),
                        })
                      }
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={3}
                      max={8}
                      className={inputClass}
                      value={row.padLength}
                      onChange={(e) =>
                        patchRow(row.kind, {
                          padLength: Number(e.target.value),
                        })
                      }
                    />
                  </td>
                  <td className="px-3 py-2 font-mono text-[12px]" dir="ltr">
                    {formatDocumentPreview(row)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end border-t border-[var(--am-border-subtle)] p-3">
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-4 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </PageSurface>
    </PageFrame>
  );
}

export function DocumentNumberingWorkspace() {
  return (
    <ToastProvider>
      <DocumentNumberingInner />
    </ToastProvider>
  );
}