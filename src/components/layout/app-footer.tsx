"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

import { APP_VERSION } from "@/lib/app-version";
import { cn } from "@/lib/cn";

const ROOTK_SITE = "https://rootk-eg.com";

/** Persistent shell footer — Rootk credit + product version on every ERP page. */
export function AppFooter() {
  const pathname = usePathname();
  /* Client reference dashboard has no shell footer; reclaim vertical space. */
  if (pathname === "/dashboard" || pathname === "/") {
    return null;
  }

  return (
    <footer
      aria-label="Application footer"
      className={cn(
        // Desktop shell chrome only — hidden on mobile (bottom nav owns that edge).
        "relative z-20 hidden shrink-0 lg:block",
        "border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
        "px-[var(--am-page-gutter-mobile)] pt-2.5 pb-2",
        "sm:px-[var(--am-page-gutter-tablet)]",
        "lg:px-[var(--am-page-gutter-desktop)]",
      )}
    >
      <div
        className="mx-auto flex w-full max-w-[var(--am-content-max)] flex-wrap items-center justify-center gap-x-3 gap-y-1.5"
        dir="ltr"
      >
        <a
          href={ROOTK_SITE}
          target="_blank"
          rel="noopener noreferrer"
          className="am-focus-ring group inline-flex items-center gap-2.5 rounded-[var(--am-radius-md)] px-1.5 py-1 outline-none am-transition-colors hover:bg-[var(--am-surface-raised)] focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]"
          aria-label="Developed by Rootk Systems"
        >
          <span className="inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[var(--am-radius-sm)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <Image
              src="/brand/rootk-systems-logo.png"
              alt=""
              width={1024}
              height={854}
              className="h-[18px] w-auto max-w-[22px] object-contain object-center"
              priority={false}
            />
          </span>
          <span className="text-[11.5px] font-medium tracking-[0.01em] text-[var(--am-text-secondary)] group-hover:text-[var(--am-text-primary)]">
            Developed by Rootk Systems
          </span>
        </a>
        <span
          className="hidden h-3.5 w-px bg-[var(--am-border-strong)] sm:block"
          aria-hidden
        />
        <span className="rounded-[var(--am-radius-sm)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--am-text-muted)]">
          v{APP_VERSION}
        </span>
      </div>
    </footer>
  );
}
