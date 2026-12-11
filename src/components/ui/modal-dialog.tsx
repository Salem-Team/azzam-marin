"use client";

import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { cn } from "@/lib/cn";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

/** Top-most open modal id — Escape / backdrop only close the stack top. */
const modalStack: string[] = [];

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "xl";
  /**
   * Stacking layer for nested dialogs (default 80).
   * Use 90+ when opening from inside another modal.
   */
  layer?: number;
  /** Called before close when user hits Escape / backdrop; return false to block. */
  onRequestClose?: () => boolean | void;
}

export function ModalDialog({
  open,
  onClose,
  title,
  children,
  footer,
  size = "lg",
  layer = 80,
  onRequestClose,
}: ModalDialogProps) {
  const titleId = useId();
  const instanceId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  useEffect(() => {
    if (!open) return;
    modalStack.push(instanceId);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      focusable?.focus();
    }, 0);
    return () => {
      const idx = modalStack.lastIndexOf(instanceId);
      if (idx >= 0) modalStack.splice(idx, 1);
      if (modalStack.length === 0) {
        document.body.style.overflow = prev;
      }
      window.clearTimeout(t);
    };
  }, [open, instanceId]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (modalStack[modalStack.length - 1] !== instanceId) return;
      // Portaled entity-select menus own Escape while open.
      if (document.querySelector("[data-am-entity-select-panel]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const ok = onRequestClose?.();
      if (ok === false) return;
      onClose();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose, onRequestClose, instanceId]);

  if (!open || !mounted) return null;

  function requestClose() {
    if (modalStack[modalStack.length - 1] !== instanceId) return;
    const ok = onRequestClose?.();
    if (ok === false) return;
    onClose();
  }

  const maxWidth =
    size === "xl"
      ? "sm:max-w-3xl"
      : size === "lg"
        ? "sm:max-w-2xl"
        : "sm:max-w-md";

  return createPortal(
    <div
      className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4"
      style={{ zIndex: layer }}
    >
      <button
        type="button"
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--am-navy-950)_40%,transparent)] backdrop-blur-[1px] am-transition-colors"
        aria-label="Close"
        onClick={requestClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "relative z-[1] mx-auto flex max-h-[min(92dvh,840px)] w-full flex-col overflow-hidden rounded-t-[var(--am-radius-xl)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-lg)] sm:rounded-[var(--am-radius-xl)]",
          maxWidth,
        )}
      >
        <div className="relative flex shrink-0 items-center justify-center border-b border-[var(--am-border-default)] px-4 py-3.5 sm:px-6">
          <h2
            id={titleId}
            className="max-w-[calc(100%-3rem)] truncate text-center text-[15px] font-bold text-[var(--am-text-primary)]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            className="am-touch-target am-focus-ring absolute end-3 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-[var(--am-radius-md)] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] sm:end-4"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          {children}
        </div>
        {footer ? (
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-3.5 sm:justify-end sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
