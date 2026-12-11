"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

/** Gap between the anchor and the panel, and the minimum viewport margin. */
const GAP = 8;
const EDGE = 8;

/** Above page chrome (banners, KPI overlap, sticky headers); below modals' nested layers. */
const DEFAULT_Z = 90;

interface DropdownPanelProps {
  children: ReactNode;
  className?: string;
  align?: "start" | "end";
  id?: string;
  role?: string;
  "aria-label"?: string;
  /**
   * Outside click / Escape closes the panel. Clicks on the anchor (the
   * panel's parent, which holds the trigger) are ignored so the trigger can
   * toggle itself.
   */
  onDismiss?: () => void;
  /** Stacking order override (e.g. a menu opened inside a modal layer ≥ 90). */
  zIndex?: number;
}

type Placement = {
  top: number;
  left: number;
  maxHeight: number;
  origin: "top" | "bottom";
};

/**
 * Floating menu panel anchored to its parent element (the `relative` wrapper
 * around the trigger). Rendered in a portal with fixed positioning so it is
 * never clipped by `overflow: hidden` containers (module banners, cards,
 * scrolling tables) or covered by later siblings (overlapping KPI rows).
 * Flips above the anchor when there is no room below and stays on-screen.
 */
export function DropdownPanel({
  children,
  className,
  align = "end",
  id,
  role,
  "aria-label": ariaLabel,
  onDismiss,
  zIndex = DEFAULT_Z,
}: DropdownPanelProps) {
  const markerRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const mounted = useSyncExternalStore(subscribeNoop, getClientMounted, getServerMounted);

  useLayoutEffect(() => {
    if (!mounted) return;
    const anchor = markerRef.current?.parentElement;
    if (!anchor) return;

    const update = () => {
      const panel = panelRef.current;
      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = panel?.offsetWidth ?? 0;
      const height = panel?.scrollHeight ?? 0;

      const below = vh - rect.bottom - GAP - EDGE;
      const above = rect.top - GAP - EDGE;
      const openUp = height > below && above > below;
      const maxHeight = Math.max(120, openUp ? above : below);
      const shown = Math.min(height, maxHeight);

      const rtl = getComputedStyle(anchor).direction === "rtl";
      const alignRight = (align === "end") !== rtl;
      // Keep the panel inside the page content (never over the sidebar) when
      // the anchor lives in <main>; otherwise inside the viewport.
      const main = anchor.closest("main")?.getBoundingClientRect();
      const minX = Math.max(EDGE, main ? main.left + EDGE : EDGE);
      const maxX = Math.min(vw - EDGE, main ? main.right - EDGE : vw - EDGE);
      let left = alignRight ? rect.right - width : rect.left;
      // Not enough room on the preferred side → open toward the other side.
      if (left < minX || left + width > maxX) {
        const flipped = alignRight ? rect.left : rect.right - width;
        if (flipped >= minX && flipped + width <= maxX) left = flipped;
      }
      left = Math.min(Math.max(minX, left), Math.max(minX, maxX - width));

      setPlacement({
        top: openUp ? rect.top - GAP - shown : rect.bottom + GAP,
        left,
        maxHeight,
        origin: openUp ? "bottom" : "top",
      });
    };

    update();
    // Re-measure once the panel has real dimensions.
    const raf = requestAnimationFrame(update);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (ro && panelRef.current) ro.observe(panelRef.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [mounted, align]);

  useEffect(() => {
    if (!onDismiss) return;
    const anchor = markerRef.current?.parentElement;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (panelRef.current?.contains(t) || anchor?.contains(t)) return;
      onDismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDismiss]);

  // React listens on the document root, so consumers' own document/window
  // listeners would still run after a plain stopPropagation.
  const stop = (e: { stopPropagation: () => void; nativeEvent: Event }) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
  };

  return (
    <>
      <span ref={markerRef} hidden aria-hidden />
      {mounted
        ? createPortal(
            <div
              ref={panelRef}
              id={id}
              role={role}
              aria-label={ariaLabel}
              data-am-dropdown=""
              // Portaled content is outside the trigger wrapper in the DOM:
              // keep its presses from reaching consumers' "outside click" listeners.
              onMouseDown={stop}
              onPointerDown={stop}
              className={cn(
                "am-surface-panel am-dropdown-panel fixed min-w-[220px] overflow-y-auto overflow-x-hidden py-1 shadow-[var(--am-shadow-md)]",
                className,
              )}
              style={
                {
                  zIndex,
                  top: placement?.top ?? 0,
                  left: placement?.left ?? 0,
                  maxHeight: placement?.maxHeight,
                  visibility: placement ? "visible" : "hidden",
                  transformOrigin: `${placement?.origin ?? "top"} ${align === "end" ? "right" : "left"}`,
                  "--am-dropdown-origin-x": align === "end" ? "end" : "start",
                } as CSSProperties
              }
            >
              {children}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function DropdownBackdrop({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      className="am-dropdown-backdrop fixed inset-0 z-[55] cursor-default bg-[color-mix(in_srgb,var(--am-navy-950)_18%,transparent)] backdrop-blur-[1px]"
      aria-hidden
      tabIndex={-1}
      onClick={onClose}
    />
  );
}
