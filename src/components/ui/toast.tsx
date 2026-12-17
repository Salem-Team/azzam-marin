"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

export type ToastPushOptions = {
  /** Keep until dismissed. Defaults true for error. */
  persistent?: boolean;
  /** Auto-dismiss ms when not persistent. Default 3200. */
  durationMs?: number;
};

interface ToastContextValue {
  push: (
    message: string,
    tone?: ToastTone,
    options?: ToastPushOptions,
  ) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/**
 * FE-15: a toast pushed right before a route change dies with the old page's
 * provider. Queue it here; the next provider to mount shows it (in memory only).
 */
const pendingNavigationToasts: { message: string; tone: ToastTone }[] = [];

export function queueToastForNextPage(message: string, tone: ToastTone = "success"): void {
  pendingNavigationToasts.push({ message, tone });
}

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const { locale } = useLocale();
  const dismissLabel = locale === "ar" ? "إخفاء الإشعار" : "Dismiss";
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  const push = useCallback(
    (
      message: string,
      tone: ToastTone = "success",
      options?: ToastPushOptions,
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const persistent = options?.persistent ?? tone === "error";
      setItems((prev) => [...prev, { id, message, tone }]);
      if (!persistent) {
        const ms = options?.durationMs ?? 3200;
        window.setTimeout(() => {
          setItems((prev) => prev.filter((t) => t.id !== id));
        }, ms);
      }
    },
    [],
  );

  useEffect(() => {
    if (pendingNavigationToasts.length === 0) return;
    const t = window.setTimeout(() => {
      for (const q of pendingNavigationToasts.splice(0)) push(q.message, q.tone);
    }, 0);
    return () => window.clearTimeout(t);
  }, [push]);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted
        ? createPortal(
            <div
              className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--am-bottom-chrome-offset)+12px)] z-[90] flex flex-col items-center gap-2 px-3 lg:bottom-6"
              aria-live="polite"
            >
              {items.map((item) => (
                <div
                  key={item.id}
                  role="status"
                  className={cn(
                    "pointer-events-auto flex max-w-md items-start gap-2 rounded-[var(--am-radius-lg)] border px-3.5 py-2.5 text-[13px] font-medium shadow-[var(--am-shadow-md)]",
                    item.tone === "success" &&
                      "border-[color-mix(in_srgb,var(--am-success-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
                    item.tone === "error" &&
                      "border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
                    item.tone === "info" &&
                      "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)]",
                  )}
                >
                  {item.tone === "success" ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  ) : (
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1">{item.message}</span>
                  <button
                    type="button"
                    className="am-focus-ring -me-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md opacity-70 hover:opacity-100"
                    onClick={() =>
                      setItems((prev) => prev.filter((t) => t.id !== item.id))
                    }
                    aria-label={dismissLabel}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      push: () => {
        /* no-op outside provider */
      },
    };
  }
  return ctx;
}
