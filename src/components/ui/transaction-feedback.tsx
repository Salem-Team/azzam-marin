"use client";

import Link from "next/link";
import {
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  CircleAlert,
  History,
  Info,
  TriangleAlert,
  X,
} from "lucide-react";

import { DropdownPanel } from "@/components/ui/dropdown-panel";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import {
  dismissTransactionFeedback,
  getActiveTransactionFeedback,
  getTransactionFeedbackServerSnapshot,
  listTransactionFeedbackHistory,
  pushTransactionFeedback,
  subscribeTransactionFeedback,
  type TransactionFeedback,
  type TransactionFeedbackAction,
  type TransactionFeedbackTone,
} from "@/lib/transaction-feedback-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

function ToneGlyph({
  tone,
  className,
}: {
  tone: TransactionFeedbackTone;
  className?: string;
}) {
  switch (tone) {
    case "success":
      return <CheckCircle2 className={className} aria-hidden />;
    case "error":
      return <CircleAlert className={className} aria-hidden />;
    case "warning":
      return <TriangleAlert className={className} aria-hidden />;
    default:
      return <Info className={className} aria-hidden />;
  }
}

function toneClasses(tone: TransactionFeedbackTone): string {
  switch (tone) {
    case "success":
      return "border-[color-mix(in_srgb,var(--am-success-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))]";
    case "error":
      return "border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))]";
    case "warning":
      return "border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))]";
    default:
      return "border-[var(--am-border-default)] bg-[var(--am-surface-raised)]";
  }
}

function toneText(tone: TransactionFeedbackTone): string {
  switch (tone) {
    case "success":
      return "text-[var(--am-success-600)]";
    case "error":
      return "text-[var(--am-danger-600)]";
    case "warning":
      return "text-[var(--am-warning-600)]";
    default:
      return "text-[var(--am-text-primary)]";
  }
}

export function useActiveTransactionFeedback(): TransactionFeedback | null {
  return useSyncExternalStore(
    subscribeTransactionFeedback,
    getActiveTransactionFeedback,
    getTransactionFeedbackServerSnapshot,
  );
}

/** Stable server snapshot — a fresh `[]` per call loops useSyncExternalStore. */
const EMPTY_FEEDBACK_HISTORY: readonly TransactionFeedback[] = [];

export function useTransactionFeedbackHistory(): readonly TransactionFeedback[] {
  return useSyncExternalStore(
    subscribeTransactionFeedback,
    listTransactionFeedbackHistory,
    () => EMPTY_FEEDBACK_HISTORY,
  );
}

export function publishTransactionFeedback(
  input: Parameters<typeof pushTransactionFeedback>[0],
): TransactionFeedback {
  return pushTransactionFeedback(input);
}

function ActionButtons({
  actions,
  feedbackId,
}: {
  actions: readonly TransactionFeedbackAction[];
  feedbackId: string;
}) {
  const { locale } = useLocale();
  if (!actions.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {actions.map((action) => {
        const label = locale === "ar" ? action.labelAr : action.labelEn;
        const className = action.primary
          ? "am-btn am-btn--primary am-focus-ring h-8 px-2.5 text-[12px]"
          : "am-focus-ring inline-flex h-8 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12px] font-semibold";
        if (action.href) {
          return (
            <Link
              key={action.id}
              href={action.href}
              className={className}
              onClick={() => {
                if (action.dismissOnNavigate !== false) {
                  dismissTransactionFeedback(feedbackId);
                }
              }}
            >
              {label}
            </Link>
          );
        }
        return (
          <button
            key={action.id}
            type="button"
            className={className}
            onClick={() => dismissTransactionFeedback(feedbackId)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function TransactionFeedbackBanner({
  className,
  feedback,
}: {
  className?: string;
  feedback?: TransactionFeedback | null;
}) {
  const { locale } = useLocale();
  const activeStore = useActiveTransactionFeedback();
  const active = feedback === undefined ? activeStore : feedback;
  if (!active) return null;
  const title = locale === "ar" ? active.titleAr : active.titleEn;
  const detail = locale === "ar" ? active.detailAr : active.detailEn;

  return (
    <div
      role="status"
      aria-live="polite"
      data-tx-feedback={active.id}
      className={cn(
        "rounded-[var(--am-radius-lg)] border px-3 py-2.5 shadow-[var(--am-shadow-sm)]",
        toneClasses(active.tone),
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <ToneGlyph
          tone={active.tone}
          className={cn("mt-0.5 size-4 shrink-0", toneText(active.tone))}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p
                className={cn(
                  "text-[13px] font-semibold leading-snug",
                  toneText(active.tone),
                )}
              >
                {title}
                {active.reference ? (
                  <span
                    className="ms-1.5 font-mono text-[12px] font-medium text-[var(--am-text-secondary)]"
                    dir="ltr"
                  >
                    {active.reference}
                  </span>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              className="am-focus-ring inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]"
              aria-label={locale === "ar" ? "إغلاق" : "Dismiss"}
              onClick={() => dismissTransactionFeedback(active.id)}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
          {detail ? (
            <p className="mt-1 whitespace-pre-line text-[12px] leading-snug text-[var(--am-text-secondary)]">
              {detail}
            </p>
          ) : null}
          {active.actions?.length ? (
            <ActionButtons actions={active.actions} feedbackId={active.id} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function TransactionFeedbackHistoryButton() {
  const { locale } = useLocale();
  const history = useTransactionFeedbackHistory();
  const [open, setOpen] = useState(false);
  if (!history.length) return null;
  return (
    <div className="relative">
      <button
        type="button"
        className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12px] font-semibold text-[var(--am-text-secondary)]"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <History className="size-3.5" aria-hidden />
        {locale === "ar" ? "سجل العمليات" : "Activity notices"}
        <span className="tabular-nums" dir="ltr">
          {Math.min(history.length, 99)}
        </span>
      </button>
      {open ? (
        <HistoryPopover
          history={history}
          locale={locale}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

function HistoryPopover({
  history,
  locale,
  onClose,
}: {
  history: readonly TransactionFeedback[];
  locale: Locale;
  onClose: () => void;
}) {
  return (
    <DropdownPanel
      className="w-[min(22rem,calc(100vw-2rem))] p-2"
      onDismiss={onClose}
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
          {locale === "ar" ? "أحدث النتائج" : "Recent results"}
        </p>
        <button
          type="button"
          className="am-focus-ring rounded-md px-1.5 text-[11px] font-semibold text-[var(--am-blue-700)]"
          onClick={onClose}
        >
          {locale === "ar" ? "إغلاق" : "Close"}
        </button>
      </div>
      <ul className="max-h-72 space-y-1 overflow-y-auto">
        {history.slice(0, 12).map((item) => {
          return (
            <li
              key={item.id}
              className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2.5 py-2"
            >
              <div className="flex items-start gap-2">
                <ToneGlyph
                  tone={item.tone}
                  className={cn(
                    "mt-0.5 size-3.5 shrink-0",
                    toneText(item.tone),
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold">
                    {locale === "ar" ? item.titleAr : item.titleEn}
                  </p>
                  {item.reference ? (
                    <p
                      className="font-mono text-[11px] text-[var(--am-text-secondary)]"
                      dir="ltr"
                    >
                      {item.reference}
                    </p>
                  ) : null}
                  <p
                    className="text-[10.5px] text-[var(--am-text-secondary)]"
                    dir="ltr"
                  >
                    {formatDateTime(item.createdAt, locale)}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </DropdownPanel>
  );
}

export function TransactionFeedbackHost() {
  const active = useActiveTransactionFeedback();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!mounted || !active) return null;
  return createPortal(
    <div data-am-transaction-feedback="" className="pointer-events-none fixed inset-x-0 top-[calc(var(--am-topbar-height,3.75rem)+0.5rem)] z-[85] flex justify-center px-3">
      <div className="pointer-events-auto w-full max-w-md">
        <TransactionFeedbackBanner />
      </div>
    </div>,
    document.body,
  );
}

export function TransactionFeedbackProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      {children}
      <TransactionFeedbackHost />
    </>
  );
}

export function usePublishTransactionFeedback() {
  return useCallback(
    (input: Parameters<typeof pushTransactionFeedback>[0]) =>
      pushTransactionFeedback(input),
    [],
  );
}
