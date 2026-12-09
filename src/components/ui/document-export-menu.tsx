"use client";

import { useId, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText, Printer } from "lucide-react";

import { DropdownBackdrop, DropdownPanel } from "@/components/ui/dropdown-panel";
import { useToast } from "@/components/ui/toast";
import { tdx } from "@/i18n/document-export";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadDocumentExcel } from "@/lib/document-excel";
import { openDocumentPdf, printDocument } from "@/lib/document-print";
import { useLocale } from "@/providers/locale-provider";

type DocumentExportMenuProps = {
  /** Lazy builder so heavy lookups run only on action. */
  getModel: () => DocumentExportModel | null;
  disabled?: boolean;
  className?: string;
  /** Compact trigger for table row actions. */
  compact?: boolean;
  align?: "start" | "end";
};

/**
 * Professional document export control: PDF · Excel · Print.
 * PDF uses branded print layout (Save as PDF) so Arabic renders correctly.
 */
export function DocumentExportMenu({
  getModel,
  disabled = false,
  className,
  compact = false,
  align = "end",
}: DocumentExportMenuProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const menuId = useId();

  function run(action: "pdf" | "excel" | "print") {
    try {
      const model = getModel();
      if (!model) {
        toast.push(tdx(locale, "dx.toast.error"), "error");
        setOpen(false);
        return;
      }
      if (action === "excel") {
        downloadDocumentExcel(model);
        toast.push(tdx(locale, "dx.toast.excel"), "success");
      } else if (action === "print") {
        const ok = printDocument(model);
        toast.push(
          ok ? tdx(locale, "dx.toast.print") : tdx(locale, "dx.toast.error"),
          ok ? "success" : "error",
        );
      } else {
        const ok = openDocumentPdf(model);
        toast.push(
          ok ? tdx(locale, "dx.toast.pdf") : tdx(locale, "dx.toast.error"),
          ok ? "success" : "error",
        );
      }
    } catch {
      toast.push(tdx(locale, "dx.toast.error"), "error");
    }
    setOpen(false);
  }

  const items = [
    {
      id: "pdf" as const,
      label: tdx(locale, "dx.pdf"),
      hint: tdx(locale, "dx.pdfHint"),
      icon: FileText,
    },
    {
      id: "excel" as const,
      label: tdx(locale, "dx.excel"),
      hint: tdx(locale, "dx.excelHint"),
      icon: FileSpreadsheet,
    },
    {
      id: "print" as const,
      label: tdx(locale, "dx.print"),
      hint: tdx(locale, "dx.printHint"),
      icon: Printer,
    },
  ];

  return (
    <div className={cn("relative inline-flex", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "am-btn am-btn--secondary inline-flex items-center gap-1.5",
          compact && "h-8 px-2.5 text-[12px]",
          disabled && "opacity-50",
        )}
      >
        <Download className={compact ? "size-3.5" : "size-3.5"} aria-hidden />
        <span>{tdx(locale, "dx.menu")}</span>
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </button>

      {open ? (
        <>
          <DropdownBackdrop onClose={() => setOpen(false)} />
          <DropdownPanel
            id={menuId}
            role="menu"
            aria-label={tdx(locale, "dx.menu")}
            align={align}
            className="z-[60] min-w-[240px] p-1"
          >
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className={cn(
                    "flex w-full items-start gap-2.5 rounded-[8px] px-2.5 py-2 text-start outline-none am-transition-colors",
                    "hover:bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))]",
                    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
                  )}
                  onClick={() => run(item.id)}
                >
                  <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-page))] text-[var(--am-blue-700)]">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-[var(--am-text-primary)]">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--am-text-secondary)]">
                      {item.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </DropdownPanel>
        </>
      ) : null}
    </div>
  );
}
