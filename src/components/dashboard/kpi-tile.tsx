"use client";

import Link from "next/link";
import type { ComponentType, CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

/** Soft pastel wells matching the client dashboard reference tones. */
export const KPI_TONES = {
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_18%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  purple:
    "bg-[color-mix(in_srgb,var(--am-purple-600)_16%,var(--am-surface-raised))] text-[var(--am-purple-600)]",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_18%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  red: "bg-[color-mix(in_srgb,var(--am-danger-600)_16%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
} as const;

export type KpiTone = keyof typeof KPI_TONES;

const VALUE_TONES: Record<KpiTone | "neutral", string> = {
  red: "text-[var(--am-danger-600)]",
  orange: "text-[var(--am-warning-600)]",
  green: "text-[var(--am-success-600)]",
  blue: "text-[var(--am-blue-700)]",
  purple: "text-[var(--am-text-primary)]",
  neutral: "text-[var(--am-text-primary)]",
};

interface KpiTileProps {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: KpiTone;
  label: string;
  value: string;
  /** Colour of the value text (defaults to the tone, purple → neutral). */
  valueTone?: KpiTone | "neutral";
  /** Footer caption at the start edge. */
  footer?: ReactNode;
  /** Trailing footer element (trend chip, badge). */
  footerEnd?: ReactNode;
  /** When set the tile navigates; otherwise it renders as a static card. */
  href?: string;
  ariaLabel?: string;
  title?: string;
}

/**
 * Dashboard KPI tile — icon well at the start edge, title + value beside it,
 * footer row below. Shared by the dashboard and module overviews so every
 * KPI strip keeps the same structure, spacing and heights.
 */
export function KpiTile({
  icon: Icon,
  tone,
  label,
  value,
  valueTone,
  footer,
  footerEnd,
  href,
  ariaLabel,
  title,
}: KpiTileProps) {
  const { dir } = useLocale();
  const className = cn(
    "@container/kpi group flex h-full min-h-[92px] min-w-0 flex-col justify-between gap-1.5 rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-3 py-2.5 @max-[170px]/kpi:px-2.5",
    "shadow-[0_2px_10px_rgba(8,60,130,0.08)] outline-none am-transition-colors lg:px-3.5",
    href &&
      "hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] hover:shadow-[var(--am-shadow-md)] focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-surface-page)]",
  );

  const body = (
    <>
      {/*
        Wide card: icon spans title + value (reference layout).
        Narrow card (<170px content): value drops to its own full-width row
        and scales with the card so it never truncates.
      */}
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 @max-[170px]/kpi:gap-x-1.5">
        <span
          className={cn(
            "row-span-2 inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] am-transition-transform xl:size-11",
            href && "group-hover:scale-[1.04]",
            "@max-[170px]/kpi:row-span-1 @max-[170px]/kpi:size-7 @max-[170px]/kpi:rounded-[8px]",
            KPI_TONES[tone],
          )}
        >
          <Icon
            className="size-[20px] xl:size-[22px] @max-[170px]/kpi:size-[15px]"
            aria-hidden
          />
        </span>
        <p
          className="min-w-0 self-end text-balance break-words text-start text-[12px] font-bold leading-snug text-[var(--am-text-primary)] xl:text-[12.5px] @max-[170px]/kpi:self-center @max-[170px]/kpi:text-[11.5px]"
          dir="auto"
        >
          {label}
        </p>
        <p
          className={cn(
            // UI-N02: `am-kpi-value` sizes the text to fit; truncate stays only
            // as a last resort below the 11px floor (title keeps the full value).
            "am-text-financial am-kpi-value self-start truncate text-start font-extrabold leading-none tracking-tight",
            "@max-[170px]/kpi:col-span-2 @max-[170px]/kpi:mt-0.5",
            VALUE_TONES[valueTone ?? tone],
          )}
          style={{ "--am-kpi-chars": Math.max(value.length, 9) } as CSSProperties}
          title={value}
        >
          <span dir="ltr">{value}</span>
        </p>
      </div>

      <div className="flex min-h-[14px] min-w-0 items-end justify-between gap-1.5">
        <span
          className="min-w-0 flex-1 text-balance break-words text-start text-[10.5px] font-medium leading-tight text-[var(--am-text-secondary)] xl:text-[11px] @max-[170px]/kpi:text-[10px]"
          dir="auto"
        >
          {footer}
        </span>
        {footerEnd}
      </div>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        title={title}
        aria-label={ariaLabel ?? label}
        dir={dir}
        className={className}
      >
        {body}
      </Link>
    );
  }
  return (
    <div title={title} dir={dir} className={className}>
      {body}
    </div>
  );
}
