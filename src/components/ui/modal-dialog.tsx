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
import { useLocale } from "@/providers/locale-provider";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

/** Top-most open modal id — Escape / backdrop only close the stack top. */
const modalStack: string[] = [];

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/** Portaled UI that may legitimately hold focus while a modal is open. */
const FOCUS_ALLOWED_OUTSIDE =
  "[data-am-entity-select-panel], [data-am-dropdown], [aria-live], [role=status], [role=alert], [role=listbox], [role=menu], [data-am-transaction-feedback]";

/**
 * Last element focused outside any dialog. A child with `autoFocus` moves focus
 * into the panel during commit — before the open effect can read the trigger.
 */
let lastFocusedOutsideDialog: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener(
    "focusin",
    (e) => {
      const el = e.target;
      if (el instanceof HTMLElement && !el.closest("[role=dialog]")) lastFocusedOutsideDialog = el;
    },
    true,
  );
}

function focusableIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.getClientRects().length > 0 && !el.closest("[inert]"),
  );
}

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "xl" | "2xl";
  /**
   * `brand` renders the navy ribbon header used by dashboard-style modules
   * (start-aligned title, optional icon + subtitle). Default keeps the
   * centered neutral header.
   */
  variant?: "default" | "brand";
  /** Brand header only: line under the title. */
  subtitle?: ReactNode;
  /** Brand header only: icon well at the start edge. */
  icon?: ReactNode;
  /** Optional class for the scrolling body (padding / background overrides). */
  bodyClassName?: string;
  /**
   * Stacking layer for nested dialogs (default 80).
   * Use 90+ when opening from inside another modal.
   */
  layer?: number;
  /** Called before close when user hits Escape / backdrop; return false to block. */
  onRequestClose?: () => boolean | void;
  /** Rendered as `data-am-modal` on the portal root (outside-click guards). */
  scope?: string;
}

export function ModalDialog({
  open,
  onClose,
  title,
  children,
  footer,
  size = "lg",
  variant = "default",
  subtitle,
  icon,
  bodyClassName,
  layer = 80,
  onRequestClose,
  scope,
}: ModalDialogProps) {
  const titleId = useId();
  const instanceId = useId();
  // A11Y-01: the header X is the dialog's only visible close control; name it in the UI language.
  const { locale } = useLocale();
  const closeLabel = locale === "ar" ? "إغلاق" : "Close";
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  useEffect(() => {
    if (!open) return;
    // FE-02: remember the trigger so focus returns to it when the dialog closes.
    const active = document.activeElement;
    const returnTo =
      active instanceof HTMLElement && active !== document.body && !panelRef.current?.contains(active)
        ? active
        : lastFocusedOutsideDialog;
    modalStack.push(instanceId);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const first = focusableIn(panel)[0];
      if (first) first.focus();
      else panel.focus();
    }, 0);
    return () => {
      const idx = modalStack.lastIndexOf(instanceId);
      if (idx >= 0) modalStack.splice(idx, 1);
      if (modalStack.length === 0) {
        document.body.style.overflow = prev;
      }
      window.clearTimeout(t);
      if (returnTo && returnTo.isConnected) {
        window.setTimeout(() => {
          if (returnTo.isConnected) returnTo.focus({ preventScroll: true });
        }, 0);
      }
    };
  }, [open, instanceId]);

  // AM-51: keep keyboard focus inside the top-most dialog.
  useEffect(() => {
    if (!open) return;
    const isTop = () => modalStack[modalStack.length - 1] === instanceId;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab" || !isTop()) return;
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement;
      if (active instanceof Element && active.closest(FOCUS_ALLOWED_OUTSIDE)) return;
      const items = focusableIn(panel);
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const inside = active instanceof Node && panel.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    }
    function onFocusIn(e: FocusEvent) {
      if (!isTop()) return;
      const panel = panelRef.current;
      const target = e.target;
      if (!panel || !(target instanceof Element)) return;
      if (panel.contains(target) || target.closest(FOCUS_ALLOWED_OUTSIDE)) return;
      (focusableIn(panel)[0] ?? panel).focus();
    }
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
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
    size === "2xl"
      ? "sm:max-w-5xl"
      : size === "xl"
      ? "sm:max-w-3xl"
      : size === "lg"
        ? "sm:max-w-2xl"
        : "sm:max-w-md";

  return createPortal(
    <div
      className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4"
      style={{ zIndex: layer }}
      data-am-modal={scope}
    >
      <button
        type="button"
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--am-navy-950)_40%,transparent)] backdrop-blur-[1px] am-transition-colors"
        aria-hidden
        tabIndex={-1}
        onClick={requestClose}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "outline-none relative z-[1] mx-auto flex max-h-[min(92dvh,840px)] w-full flex-col overflow-hidden rounded-t-[var(--am-radius-xl)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-lg)] sm:rounded-[var(--am-radius-xl)]",
          maxWidth,
        )}
      >
        {variant === "brand" ? (
          <div className="relative flex shrink-0 items-center gap-3 overflow-hidden bg-[linear-gradient(100deg,var(--am-navy-950,#031f43)_0%,var(--am-navy-900)_55%,var(--am-navy-800)_100%)] px-4 py-3.5 pe-14 text-white sm:px-6 sm:pe-16">
            <span
              className="pointer-events-none absolute -end-10 -top-16 size-44 rounded-full border border-white/10"
              aria-hidden
            />
            <span
              className="pointer-events-none absolute -end-2 -bottom-24 size-48 rounded-full border border-white/10"
              aria-hidden
            />
            {icon ? (
              <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/12 ring-2 ring-white/25">
                {icon}
              </span>
            ) : null}
            <div className="relative min-w-0">
              <h2 id={titleId} className="truncate text-[16px] font-bold leading-tight sm:text-[17px]">
                {title}
              </h2>
              {subtitle ? (
                <div className="mt-0.5 truncate text-[11.5px] font-medium text-white/80 sm:text-[12px]">{subtitle}</div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={requestClose}
              className="am-touch-target am-focus-ring absolute end-3 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-[var(--am-radius-md)] text-white/85 hover:bg-white/12 hover:text-white sm:end-4"
              aria-label={closeLabel}
              title={closeLabel}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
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
              aria-label={closeLabel}
              title={closeLabel}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}
        <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6", bodyClassName)}>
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
