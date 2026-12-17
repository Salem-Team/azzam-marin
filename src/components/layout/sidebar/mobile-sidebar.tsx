"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

import { Sidebar } from "@/components/layout/sidebar/sidebar";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";

const DRAWER_FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MobileSidebar() {
  const { mobileOpen, closeMobile } = useShell();
  const { t, dir } = useLocale();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // FE-05: move focus into the drawer when it opens; give it back on close.
  useEffect(() => {
    if (!mobileOpen) return;
    const returnTo =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    const timer = window.setTimeout(() => closeRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  // A11Y-04: the open drawer is modal (aria-modal), so Tab / Shift+Tab stay inside it.
  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(DRAWER_FOCUSABLE)].filter(
        (el) => el.getClientRects().length > 0,
      );
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [mobileOpen]);

  return (
    <div className="lg:hidden" dir={dir}>
      <div
        className={cn(
          "am-drawer-backdrop fixed inset-0 z-40 bg-[var(--am-surface-overlay)] backdrop-blur-[4px] motion-reduce:transition-none",
          mobileOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        )}
        onClick={closeMobile}
        aria-hidden={!mobileOpen}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("shell.mobile.navLabel")}
        className={cn(
          "am-drawer-panel fixed inset-y-0 start-0 z-50 flex w-[min(300px,92vw)] max-w-[300px] shadow-[var(--am-shadow-lg)] motion-reduce:transition-none",
          "pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]",
          mobileOpen
            ? "pointer-events-auto translate-x-0 opacity-100"
            : cn(
                "pointer-events-none opacity-0",
                dir === "rtl" ? "translate-x-[108%]" : "-translate-x-[108%]",
              ),
        )}
        aria-hidden={!mobileOpen}
        inert={!mobileOpen ? true : undefined}
      >
        <div className="relative flex h-full w-full overflow-hidden">
          <button
            ref={closeRef}
            type="button"
            onClick={closeMobile}
            className="am-topbar-control am-touch-target absolute end-2 top-3 z-10 inline-flex items-center justify-center rounded-full text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)]"
            aria-label={t("shell.closeMenu")}
          >
            <X className="size-4" aria-hidden />
          </button>
          <Sidebar
            forceExpanded
            showCollapseControl={false}
            className="w-full"
            headerClassName="pe-11"
          />
        </div>
      </div>
    </div>
  );
}
