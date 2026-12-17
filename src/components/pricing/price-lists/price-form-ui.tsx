"use client";

import type { ComponentType, InputHTMLAttributes, ReactNode } from "react";
import { Check, CircleAlert } from "lucide-react";

import { tpl } from "@/i18n/price-lists-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import { useFieldLabel } from "@/components/ui/use-field-label";

export type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

export function invalidClass(invalid?: boolean) {
  return invalid
    ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
    : "border-[var(--am-border-default)]";
}

export function Field({
  label,
  required,
  hint,
  error,
  className,
  trailing,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
          {label}
          {required ? <span className="ms-0.5 text-[var(--am-danger-600)]" aria-hidden>*</span> : null}
        </span>
        {trailing}
      </div>
      {children}
      {error ? (
        <span role="alert" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </span>
      ) : hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </div>
  );
}

export function IconInput({
  icon: Icon,
  invalid,
  className,
  suffix,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon: IconType; invalid?: boolean; suffix?: ReactNode }) {
  return (
    <div className="relative">
      <Icon
        className={cn(
          "pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2",
          invalid ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
        )}
        aria-hidden
      />
      <input
        {...props}
        aria-invalid={invalid || undefined}
        className={cn(inputBase, "h-10 ps-9", suffix ? "pe-14" : "pe-3", invalidClass(invalid), className)}
      />
      {suffix ? (
        <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[11.5px] font-bold text-[var(--am-text-muted)]">{suffix}</span>
      ) : null}
    </div>
  );
}

export function SectionCard({
  step,
  total,
  icon: Icon,
  title,
  children,
  className,
}: {
  step: number;
  total: number;
  icon: IconType;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/{formatCount(total, locale)}
        </span>
      </header>
      <div className={cn("grid gap-3.5 p-4 sm:grid-cols-2", className)}>{children}</div>
    </section>
  );
}

/** Large radio card (currency, basis, status choices). */
export function ChoiceCard({
  selected,
  onSelect,
  icon: Icon,
  title,
  hint,
  tone = "blue",
  disabled,
}: {
  selected: boolean;
  onSelect: () => void;
  icon?: IconType;
  title: ReactNode;
  hint?: ReactNode;
  tone?: "blue" | "green" | "neutral";
  disabled?: boolean;
}) {
  const ring =
    tone === "green"
      ? "border-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))]"
      : tone === "neutral"
        ? "border-[var(--am-text-secondary)] bg-[var(--am-surface-page)]"
        : "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]";
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "am-focus-ring relative flex min-w-0 items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-55",
        selected ? ring : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
      )}
    >
      {Icon ? (
        <span
          className={cn(
            "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
            selected ? "bg-[var(--am-blue-700)] text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
          )}
          aria-hidden
        >
          <Icon className="size-4" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{title}</span>
        {hint ? <span className="block text-[11px] leading-snug text-[var(--am-text-muted)]">{hint}</span> : null}
      </span>
      {selected ? (
        <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
          <Check className="size-3" />
        </span>
      ) : null}
    </button>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

export function ShortcutHint() {
  const { locale } = useLocale();
  const kbd =
    "rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]";
  return (
    <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
      <kbd className={kbd}>Ctrl</kbd>+<kbd className={kbd}>Enter</kbd>
      {tpl(locale, "pl.f.shortcut")}
    </span>
  );
}

export function DiscardFooter({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const { locale } = useLocale();
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tpl(locale, "pl.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onKeep}>
          {tpl(locale, "pl.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onDiscard}>
          {tpl(locale, "pl.f.discard")}
        </button>
      </div>
    </div>
  );
}
