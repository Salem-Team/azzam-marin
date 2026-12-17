"use client";

import { CheckCircle2, CircleDollarSign, SplitSquareHorizontal } from "lucide-react";

import { formatMoneyExact } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Locale } from "@/types/i18n";

export type SettlementMode = "full" | "partial";

const QUICK_SHARES = [0.25, 0.5, 0.75] as const;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Paid now for a given mode / raw amount, capped at the total. */
export function resolveSettlement(
  mode: SettlementMode,
  raw: string,
  total: number,
): number {
  if (mode === "full") return total;
  const amount = Number(raw);
  if (!raw.trim() || !Number.isFinite(amount) || amount <= 0) return 0;
  return total > 0 ? Math.min(amount, total) : amount;
}

/** Total / paid now / remaining with a share bar. */
export function SettlementSummary({
  locale,
  currency,
  total,
  paid,
  className,
}: {
  locale: Locale;
  currency: "USD" | "EGP";
  total: number;
  paid: number;
  className?: string;
}) {
  const remaining = Math.max(0, round2(total - paid));
  const share = total > 0 ? Math.min(100, (paid / total) * 100) : 0;
  const settled = total > 0 && remaining < 0.01;
  const ar = locale === "ar";

  const cells = [
    {
      key: "total",
      label: ar ? "إجمالي الفاتورة" : "Invoice total",
      value: formatMoneyExact(total, currency, locale),
      tone: "text-[var(--am-text-primary)]",
    },
    {
      key: "paid",
      label: ar ? "المدفوع الآن" : "Paid now",
      value: formatMoneyExact(paid, currency, locale),
      tone: "text-[var(--am-blue-700)]",
    },
    {
      key: "remaining",
      label: ar ? "المتبقي" : "Remaining",
      value: formatMoneyExact(remaining, currency, locale),
      tone: settled
        ? "text-[var(--am-success-600)]"
        : "text-[var(--am-warning-600)]",
    },
  ];

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]",
        className,
      )}
    >
      <dl className="grid grid-cols-3">
        {cells.map((cell, index) => (
          <div
            key={cell.key}
            className={cn(
              "min-w-0 px-2.5 py-2.5 sm:px-3.5",
              index > 0 && "border-s border-[var(--am-border-default)]",
            )}
          >
            <dt className="text-[10.5px] font-semibold leading-tight text-[var(--am-text-secondary)] sm:text-[11px]">
              {cell.label}
            </dt>
            <dd
              className={cn(
                "mt-1 break-words text-[13px] font-bold leading-tight tabular-nums sm:text-[14.5px]",
                cell.tone,
              )}
              dir="ltr"
            >
              <span className="block text-start rtl:text-end">{cell.value}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-2.5 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
        <div
          className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-[var(--am-radius-full)] bg-[var(--am-surface-sunken)]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share)}
          aria-label={ar ? "نسبة السداد" : "Paid share"}
        >
          <div
            className={cn(
              "h-full rounded-[var(--am-radius-full)] transition-[width] duration-300 ease-out",
              settled ? "bg-[var(--am-success-600)]" : "bg-[var(--am-blue-700)]",
            )}
            style={{ width: `${share}%` }}
          />
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 text-[11.5px] font-bold tabular-nums",
            settled ? "text-[var(--am-success-600)]" : "text-[var(--am-text-secondary)]",
          )}
        >
          {settled ? <CheckCircle2 className="size-3.5" aria-hidden /> : null}
          {settled
            ? ar
              ? "سداد كامل"
              : "Fully paid"
            : `${Math.round(share)}%`}
        </span>
      </div>
    </div>
  );
}

export function SettlementAmountPanel({
  locale,
  currency,
  total,
  mode,
  onModeChange,
  amount,
  onAmountChange,
}: {
  locale: Locale;
  currency: "USD" | "EGP";
  /** Invoice total when already known (0 while lines are not entered yet). */
  total: number;
  mode: SettlementMode;
  onModeChange: (mode: SettlementMode) => void;
  amount: string;
  onAmountChange: (value: string) => void;
}) {
  const ar = locale === "ar";
  const totalKnown = total > 0;
  const numeric = Number(amount);
  const over = totalKnown && amount.trim() !== "" && numeric > total + 0.009;
  const paid = resolveSettlement(mode, amount, total);

  const modes = [
    {
      id: "full" as const,
      label: ar ? "كامل المبلغ" : "Full amount",
      icon: CircleDollarSign,
    },
    {
      id: "partial" as const,
      label: ar ? "مبلغ جزئي" : "Partial amount",
      icon: SplitSquareHorizontal,
    },
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
          {ar ? "مبلغ السداد" : "Payment amount"}
        </span>
        <div
          role="radiogroup"
          aria-label={ar ? "مبلغ السداد" : "Payment amount"}
          className="inline-flex rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-0.5"
        >
          {modes.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onModeChange(opt.id)}
                className={cn(
                  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[calc(var(--am-radius-md)-2px)] px-3 text-[12px] font-semibold transition-colors",
                  active
                    ? "bg-[var(--am-blue-700)] text-white shadow-[0_1px_2px_rgb(15_23_42/0.18)]"
                    : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "partial" ? (
        <div className="space-y-2">
          <div
            className={cn(
              "flex h-12 items-stretch overflow-hidden rounded-[var(--am-radius-md)] border bg-[var(--am-surface-raised)] transition-shadow",
              over
                ? "border-[var(--am-danger-600)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--am-danger-600)_18%,transparent)]"
                : "border-[var(--am-border-default)] focus-within:border-[var(--am-blue-700)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--am-blue-700)_16%,transparent)]",
            )}
            dir="ltr"
          >
            <span className="flex shrink-0 items-center border-e border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 text-[12px] font-bold tracking-wide text-[var(--am-text-secondary)]">
              {currency}
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label={ar ? "مبلغ السداد" : "Payment amount"}
              aria-invalid={over || undefined}
              className="min-w-0 flex-1 bg-transparent px-3 text-[17px] font-bold tabular-nums text-[var(--am-text-primary)] outline-none placeholder:text-[14px] placeholder:font-medium placeholder:text-[var(--am-text-muted)]"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                const cleaned = e.target.value
                  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
                  .replace(/[^\d.]/g, "")
                  .replace(/(\..*)\./g, "$1");
                onAmountChange(cleaned);
              }}
            />
            {totalKnown ? (
              <button
                type="button"
                onClick={() => onAmountChange(String(round2(total)))}
                className="am-focus-ring my-1.5 me-1.5 shrink-0 rounded-[var(--am-radius-sm)] px-2.5 text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_8%,transparent)]"
              >
                {ar ? "الكل" : "Max"}
              </button>
            ) : null}
          </div>

          {totalKnown ? (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SHARES.map((share) => {
                const value = round2(total * share);
                const active = Math.abs(numeric - value) < 0.005;
                return (
                  <button
                    key={share}
                    type="button"
                    onClick={() => onAmountChange(String(value))}
                    className={cn(
                      "am-focus-ring h-7 rounded-[var(--am-radius-full)] border px-3 text-[11.5px] font-semibold tabular-nums transition-colors",
                      active
                        ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)]"
                        : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] hover:text-[var(--am-text-primary)]",
                    )}
                  >
                    {Math.round(share * 100)}%
                  </button>
                );
              })}
            </div>
          ) : null}

          {over ? (
            <p role="alert" className="text-[11.5px] font-medium text-[var(--am-danger-600)]">
              {ar
                ? "المبلغ أكبر من إجمالي الفاتورة."
                : "Amount exceeds the invoice total."}
            </p>
          ) : null}
        </div>
      ) : null}

      {totalKnown ? (
        <SettlementSummary
          locale={locale}
          currency={currency}
          total={total}
          paid={paid}
        />
      ) : mode === "partial" ? (
        <p className="text-[11px] text-[var(--am-text-secondary)]">
          {ar
            ? "يظهر المتبقي بعد إدخال البنود."
            : "Remaining shows once lines are entered."}
        </p>
      ) : null}
    </div>
  );
}
