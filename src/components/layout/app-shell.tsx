"use client";

import { useRef, type ReactNode } from "react";

import { AppFooter } from "@/components/layout/app-footer";
import { DemoDataBanner } from "@/components/layout/demo-data-banner";
import { MobileBottomNav } from "@/components/layout/mobile/mobile-bottom-nav";
import { PageLoadingSkeleton } from "@/components/layout/page-loading-skeleton";
import { ActivityLogSaveBanner, StoredDataBanner } from "@/components/layout/stored-data-banner";
import { MobileSidebar } from "@/components/layout/sidebar/mobile-sidebar";
import { Sidebar } from "@/components/layout/sidebar/sidebar";
import { Topbar } from "@/components/layout/topbar/topbar";
import { useFilterScrollAnchor } from "@/components/layout/use-filter-scroll-anchor";
import { TransactionFeedbackProvider } from "@/components/ui/transaction-feedback";
import { cn } from "@/lib/cn";
import { useClientReady } from "@/lib/use-client-ready";
import { LocaleProvider, useLocale } from "@/providers/locale-provider";
import { ShellProvider, useShell } from "@/providers/shell-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { CrossTabStoreBridge } from "@/providers/cross-tab-store-bridge";
import { BarcodeScannerBridge } from "@/providers/barcode-scanner-bridge";

function ShellFrame({ children }: { children: ReactNode }) {
  const { collapsed } = useShell();
  const { dir, locale } = useLocale();
  const mainRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const anchorSpacerRef = useRef<HTMLDivElement>(null);
  useFilterScrollAnchor(mainRef, contentRef, anchorSpacerRef);
  const clientReady = useClientReady();

  return (
    <div
      className="flex h-dvh max-h-dvh w-full max-w-[100vw] overflow-x-clip overflow-y-hidden bg-[var(--am-surface-page)]"
      dir={dir}
      lang={locale}
    >
      {/*
        Fixed sidebar rail — width owned here so the aside never overflows the
        viewport edge (duplicate aside widths previously clipped RTL labels).
      */}
      <div
        className={cn(
          "sticky top-0 z-20 hidden h-dvh shrink-0 overflow-hidden lg:block",
          "am-transition-layout motion-reduce:transition-none",
          collapsed
            ? "w-[var(--am-sidebar-collapsed)] min-w-[var(--am-sidebar-collapsed)]"
            : "w-[var(--am-sidebar-expanded)] min-w-[var(--am-sidebar-expanded)] max-w-[var(--am-sidebar-expanded)]",
        )}
      >
        <Sidebar className="h-full w-full max-w-full" />
      </div>
      <MobileSidebar />
      {/*
        Always viewport-bound (all breakpoints). If this column grows with
        content, <main> gets overflow-y:auto with scrollHeight===clientHeight
        and traps wheel/touch — page looks frozen while document could scroll.

        Mobile bottom nav is in-flow (not fixed): <main> flex-1 ends above it,
        so last cards/controls never hide under chrome. No padding-bottom hack.
      */}
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden">
        <Topbar />
        <DemoDataBanner />
        <StoredDataBanner />
        <ActivityLogSaveBanner />
        <main
          ref={mainRef}
          className={cn(
            "flex min-h-0 flex-1 flex-col",
            "overflow-x-hidden overflow-y-auto overscroll-y-contain",
            "px-[var(--am-page-gutter-mobile)] py-3",
            "sm:px-[var(--am-page-gutter-tablet)]",
            "lg:px-[var(--am-page-gutter-desktop)] lg:py-3.5",
          )}
        >
          {/*
            min-h-full: at least the main viewport (full-height dashboards).
            Content may grow taller so main's overflow-y-auto becomes the scroller.
          */}
          {/*
            FE-09: until the browser data is read, page content (computed from
            empty stores) is hidden in place and a skeleton is shown instead.
          */}
          <div
            ref={contentRef}
            className="relative mx-auto flex w-full min-h-full max-w-[var(--am-content-max)] flex-col"
            aria-busy={clientReady ? undefined : true}
            data-am-loading={clientReady ? undefined : ""}
          >
            {clientReady ? null : <PageLoadingSkeleton />}
            {children}
            {/* Temporary room so a switched filter keeps its screen position (useFilterScrollAnchor). */}
            <div ref={anchorSpacerRef} aria-hidden className="shrink-0" />
          </div>
        </main>
        {/*
          Persistent shell footer on every ERP route (via AppShell).
          Outside <main> scroll so it stays pinned under content on all pages;
          sits above the mobile bottom nav on small screens.
        */}
        <AppFooter />
        <MobileBottomNav />
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <ShellProvider>
          <TransactionFeedbackProvider>
            <CrossTabStoreBridge />
            <BarcodeScannerBridge />
            <ShellFrame>{children}</ShellFrame>
          </TransactionFeedbackProvider>
        </ShellProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
