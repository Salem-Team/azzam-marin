"use client";

import Image from "next/image";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

interface ModuleBannerProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Round mark at the brand edge (icon or avatar). */
  leading?: ReactNode;
  /** Trailing controls (date filter, primary actions). */
  actions?: ReactNode;
  /** Optional line above the title (back link, breadcrumb). */
  eyebrow?: ReactNode;
  className?: string;
}

/**
 * Navy brand ribbon shared by dashboard-style module pages — same photo plane
 * and brand wash as the dashboard welcome banner, with a module title.
 */
export function ModuleBanner({
  title,
  subtitle,
  leading,
  actions,
  eyebrow,
  className,
}: ModuleBannerProps) {
  const { dir } = useLocale();
  const rtl = dir === "rtl";
  return (
    <section
      className={cn(
        "am-dash-banner relative min-h-[96px] overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-navy-900)] shadow-[var(--am-shadow-md)] sm:min-h-[100px] lg:min-h-[104px]",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[12px]">
        <Image
          src="/brand/dashboard-welcome-banner.jpg"
          alt=""
          fill
          priority
          className={cn("object-cover", rtl ? "object-[18%_48%]" : "object-[82%_48%]")}
          sizes="(max-width: 1023px) 100vw, 1400px"
        />
        <div
          className="absolute inset-0"
          style={{
            background: rtl
              ? "linear-gradient(270deg, #031f43 0%, #031f43 26%, rgba(3,31,67,0.9) 36%, rgba(6,43,87,0.5) 54%, rgba(6,43,87,0.15) 70%, transparent 86%)"
              : "linear-gradient(90deg, #031f43 0%, #031f43 26%, rgba(3,31,67,0.9) 36%, rgba(6,43,87,0.5) 54%, rgba(6,43,87,0.15) 70%, transparent 86%)",
          }}
        />
      </div>
      <div className="relative z-[2] flex h-full min-h-[inherit] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-2.5 sm:px-5">
        <div className="flex min-w-[min(100%,15rem)] flex-1 items-center gap-3">
          {leading ? <div className="hidden shrink-0 sm:block">{leading}</div> : null}
          <div className="min-w-0">
            {eyebrow ? <div className="mb-1">{eyebrow}</div> : null}
            <h1 className="line-clamp-2 break-words text-[19px] font-bold leading-tight text-white sm:text-[23px] lg:text-[26px]">
              {title}
            </h1>
            {subtitle ? (
              <div className="mt-1 text-[11.5px] font-medium text-white/85 sm:text-[12.5px]">{subtitle}</div>
            ) : null}
          </div>
        </div>
        {actions ? (
          <div className="relative z-[3] flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** White pill button for use on the navy banner. */
export const BANNER_BUTTON_CLASS =
  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-white px-3 text-[12.5px] font-bold text-[var(--am-navy-900)] shadow-[var(--am-shadow-sm)] am-transition-colors hover:bg-[color-mix(in_srgb,white_88%,var(--am-blue-700))] disabled:cursor-not-allowed disabled:opacity-50";

/** Translucent secondary button for the navy banner. */
export const BANNER_GHOST_BUTTON_CLASS =
  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] px-3 text-[12.5px] font-bold text-white shadow-[var(--am-shadow-sm)] backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)] disabled:cursor-not-allowed disabled:opacity-50";
