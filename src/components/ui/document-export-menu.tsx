"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ScanBarcode,
} from "lucide-react";

import { useToast } from "@/components/ui/toast";
import { tdx } from "@/i18n/document-export";
import { prefetchBrandLogo } from "@/lib/brand-logo";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadDocumentExcel } from "@/lib/document-excel";
import { openDocumentPdf, printDocument } from "@/lib/document-print";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type DocumentExportMenuProps = {
  /** Lazy builder so heavy lookups run only on action. */
  getModel: () => DocumentExportModel | null;
  disabled?: boolean;
  /** FE-04: why the menu is disabled; defaults to "nothing to export". */
  disabledReason?: string;
  className?: string;
  /** Compact trigger for table row actions. */
  compact?: boolean;
  align?: "start" | "end";
};

type PanelCoords = { top: number; left: number; width: number };

const PANEL_WIDTH = 260;
const PANEL_GAP = 8;
const VIEWPORT_PAD = 8;

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

function computePanelCoords(
  trigger: HTMLElement,
  align: "start" | "end",
): PanelCoords {
  const rect = trigger.getBoundingClientRect();
  const width = Math.min(PANEL_WIDTH, window.innerWidth - VIEWPORT_PAD * 2);
  const isRtl = document.documentElement.dir === "rtl";
  // Visual "end" of the trigger in both directions.
  let left =
    align === "end"
      ? isRtl
        ? rect.left
        : rect.right - width
      : isRtl
        ? rect.right - width
        : rect.left;
  left = Math.min(
    Math.max(left, VIEWPORT_PAD),
    window.innerWidth - width - VIEWPORT_PAD,
  );
  const estimatedHeight = 300;
  const below = rect.bottom + PANEL_GAP;
  const above = rect.top - PANEL_GAP - estimatedHeight;
  const top =
    below + estimatedHeight > window.innerHeight - VIEWPORT_PAD && above > VIEWPORT_PAD
      ? above
      : Math.min(below, window.innerHeight - VIEWPORT_PAD);
  return { top, left, width };
}

/**
 * Professional document export control: PDF · Excel · Print.
 * Portals the menu to document.body so table overflow cannot clip it.
 */
export function DocumentExportMenu({
  getModel,
  disabled = false,
  disabledReason,
  className,
  compact = false,
  align = "end",
}: DocumentExportMenuProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  const close = useCallback(() => setOpen(false), []);

  // Warm compact logo before the user picks PDF/Print so the click stays sync.
  useEffect(() => {
    prefetchBrandLogo();
  }, []);

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setCoords(computePanelCoords(trigger, align));
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords, locale]);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      triggerRef.current?.focus();
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      close();
    };

    const onReposition = () => updateCoords();

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, close, updateCoords]);

  function run(action: "pdf" | "excel" | "print" | "printBarcode") {
    // Keep window.open / download inside the click gesture — close UI after.
    try {
      const model = getModel();
      if (!model) {
        toast.push(tdx(locale, "dx.toast.error"), "error");
        close();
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
      } else if (action === "printBarcode") {
        const ok = printDocument(model, { withBarcode: true });
        toast.push(
          ok
            ? tdx(locale, "dx.toast.printBarcode")
            : tdx(locale, "dx.toast.error"),
          ok ? "success" : "error",
        );
      } else {
        const ok = openDocumentPdf(model);
        toast.push(
          ok ? tdx(locale, "dx.toast.pdf") : tdx(locale, "dx.toast.error"),
          ok ? "success" : "error",
        );
      }
    } catch (err) {
      console.error("[document-export]", err);
      toast.push(tdx(locale, "dx.toast.error"), "error");
    }
    close();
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
    {
      id: "printBarcode" as const,
      label: tdx(locale, "dx.printBarcode"),
      hint: tdx(locale, "dx.printBarcodeHint"),
      icon: ScanBarcode,
    },
  ];

  const panel =
    open && mounted && coords
      ? createPortal(
          <div
            ref={panelRef}
            id={menuId}
            role="menu"
            aria-label={tdx(locale, "dx.menu")}
            className={cn(
              "am-surface-panel am-dropdown-panel fixed z-[80] overflow-hidden p-1 shadow-[var(--am-shadow-lg)]",
            )}
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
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
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    run(item.id);
                  }}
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
          </div>,
          document.body,
        )
      : null;

  return (
    <div
      className={cn("relative inline-flex", className)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={disabled ? (disabledReason ?? nothingToExportTitle(locale)) : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((v) => !v);
        }}
        className={cn(
          "am-btn am-btn--secondary inline-flex items-center gap-1.5",
          compact && "h-8 px-2.5 text-[12px]",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <Download className="size-3.5" aria-hidden />
        <span>{tdx(locale, "dx.menu")}</span>
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </button>
      {panel}
    </div>
  );
}
