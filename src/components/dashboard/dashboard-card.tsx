import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

interface DashboardCardProps {
  title?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  iconClassName?: string;
  /** Module destination — card surface navigates; header actions stay interactive. */
  href?: string;
  /** Accessible name for the card navigation link (defaults to title). */
  hrefLabel?: string;
  /**
   * Reference mockup uses deep navy panel headers with white type.
   * Default keeps the light chrome used on non-dashboard surfaces.
   */
  headerTone?: "default" | "navy" | "tab" | "plain";
}

/**
 * Navy title tab — hugs the card's top/start edges; its bottom-end corner is
 * rounded so the tab reads as a label sitting on the light header strip.
 */
const TAB_CLASS =
  "self-stretch max-w-full shrink-0 rounded-ee-[14px] bg-[linear-gradient(90deg,var(--am-navy-900)_0%,var(--am-navy-800)_70%,color-mix(in_srgb,var(--am-blue-700)_55%,var(--am-navy-800))_100%)] px-3.5 py-1.5 shadow-[0_2px_6px_rgba(6,26,58,0.25)] rtl:bg-[linear-gradient(270deg,var(--am-navy-900)_0%,var(--am-navy-800)_70%,color-mix(in_srgb,var(--am-blue-700)_55%,var(--am-navy-800))_100%)] lg:px-4";

export function DashboardCard({
  title,
  icon,
  action,
  children,
  className,
  bodyClassName,
  headerClassName,
  iconClassName,
  href,
  hrefLabel,
  headerTone = "default",
}: DashboardCardProps) {
  const navigable = Boolean(href);
  const navLabel = hrefLabel ?? title;
  const navy = headerTone === "navy";
  /** Reference mid row: navy title tab on the start edge, light header strip. */
  const tab = headerTone === "tab";
  /** Reference bottom row: white header, bold title followed by a blue glyph. */
  const plain = headerTone === "plain";

  const iconEl = icon ? (
    <span
      className={
        iconClassName ??
        (plain
          ? "inline-flex shrink-0 items-center justify-center text-[var(--am-blue-700)] [&_svg]:size-[18px]"
          : navy
          ? "inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-white/15 text-white"
          : "inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-[var(--am-blue-100)] text-[var(--am-blue-700)]")
      }
    >
      {icon}
    </span>
  ) : null;

  const titleEl = title ? (
    <h2
      className={cn(
        "truncate text-[14px]",
        navy || tab ? "font-semibold text-white" : "font-bold text-[var(--am-text-primary)]",
        plain && "text-[14.5px]",
      )}
    >
      {title}
    </h2>
  ) : null;

  // Tab tone renders the title alone inside the navy tab (no icon, as in the reference).
  const headingContent = tab ? (
    titleEl
  ) : plain ? (
    <>
      {titleEl}
      {iconEl}
    </>
  ) : (
    <>
      {iconEl}
      {titleEl}
    </>
  );

  return (
    <section
      data-navigable={navigable ? "true" : undefined}
      className={cn(
        "am-dashboard-card relative flex min-h-0 min-w-0 flex-col rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]",
        !className?.includes("h-") && "h-full",
        !className?.includes("overflow-") && "overflow-hidden",
        navigable &&
          "am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] hover:shadow-[var(--am-shadow-md)]",
        className,
      )}
    >
      {title ? (
        <header
          className={cn(
            /* Wraps: when the title and action do not fit, the action drops to its own line instead of truncating the title. */
            "relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 overflow-visible",
            tab
              ? "min-h-[34px] border-b border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised)),var(--am-surface-raised))] pe-2 lg:pe-2.5"
              : "px-2.5 py-1.5 lg:px-3",
            navy &&
              "border-b border-white/10 bg-[linear-gradient(90deg,var(--am-navy-900)_0%,var(--am-navy-800)_55%,var(--am-blue-700)_160%)]",
            (headerTone === "default" || plain) &&
              "border-b border-[var(--am-border-default)]",
            plain && "py-2",
            headerClassName,
          )}
        >
          {href && navLabel ? (
            <Link
              href={href}
              aria-label={navLabel}
              className={cn(
                "flex min-w-0 items-center gap-2 outline-none",
                tab ? cn(TAB_CLASS, "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70") : "flex-[1_1_auto] rounded-md",
                navy
                  ? "focus-visible:ring-2 focus-visible:ring-white/70"
                  : !tab && "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
              )}
            >
              {headingContent}
            </Link>
          ) : (
            <div
              className={cn(
                "flex min-w-0 items-center gap-2",
                tab ? TAB_CLASS : "flex-[1_1_auto]",
              )}
            >
              {headingContent}
            </div>
          )}

          {action ? (
            <div
              className={cn(
                "relative z-30 ms-auto max-w-full shrink-0",
                tab && "py-1",
                navy &&
                  "[&_button]:border-white/20 [&_button]:bg-white/10 [&_button]:text-white [&_button[data-active=true]]:bg-white [&_button[data-active=true]]:text-[var(--am-navy-900)]",
              )}
              data-card-action=""
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
            >
              {action}
            </div>
          ) : null}
        </header>
      ) : null}

      <div className="relative z-10 flex min-h-0 w-full min-w-0 flex-1 flex-col">
        {href && navLabel ? (
          <Link
            href={href}
            aria-label={navLabel}
            tabIndex={-1}
            className="am-card-nav absolute inset-0 z-[1] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]"
          />
        ) : null}

        <div
          className={cn(
            "relative z-[2] min-h-0 w-full min-w-0 flex-1",
            navigable &&
              "pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_[role=listbox]]:pointer-events-auto [&_[data-card-action]]:pointer-events-auto [&_.am-record-row]:pointer-events-auto",
            !bodyClassName?.includes("p-") && "p-3.5",
            bodyClassName,
          )}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
