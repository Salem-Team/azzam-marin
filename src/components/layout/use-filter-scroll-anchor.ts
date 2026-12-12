"use client";

import { usePathname } from "next/navigation";
import { useEffect, type RefObject } from "react";

/** Controls whose activation swaps the content below them (tabs, segmented filters). */
const TRIGGER =
  '[role="tab"],[role="radio"],button[aria-pressed],[data-scroll-anchor]';

/** How long after a switch late renders (charts, lazy rows) are still corrected. */
const SETTLE_MS = 700;

/**
 * Keeps a clicked tab / segmented filter (or a changed <select>) at the same
 * on-screen position while the content around it changes height, so switching
 * filters never makes the page jump and the user never has to scroll back.
 *
 * When the new content is shorter than needed to hold the position, a bottom
 * spacer is added; it is dropped as soon as it scrolls fully out of view (no
 * visible jump) or on navigation.
 */
export function useFilterScrollAnchor(
  mainRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  spacerRef: RefObject<HTMLElement | null>,
) {
  const pathname = usePathname();

  useEffect(() => {
    const main = mainRef.current;
    const content = contentRef.current;
    const spacerEl = spacerRef.current;
    if (!main || !content || !spacerEl) return;

    let spacer = 0;
    let stop: (() => void) | null = null;

    const setSpacer = (px: number) => {
      spacer = Math.max(0, Math.ceil(px));
      spacerEl.style.height = spacer ? `${spacer}px` : "";
    };

    const anchor = (el: Element) => {
      stop?.();
      const startTop = el.getBoundingClientRect().top;

      const correct = () => {
        if (!el.isConnected) return;
        const delta = el.getBoundingClientRect().top - startTop;
        if (Math.abs(delta) < 1) return;
        const target = main.scrollTop + delta;
        const max = main.scrollHeight - main.clientHeight;
        if (target > max) setSpacer(spacer + (target - max));
        main.scrollTop = target;
      };

      const ro = new ResizeObserver(correct);
      // The wrapper itself can shrink inside <main>; watch what actually grows.
      ro.observe(content);
      for (const child of Array.from(content.children)) {
        if (child !== spacerEl) ro.observe(child);
      }
      let raf = requestAnimationFrame(() => {
        correct();
        raf = requestAnimationFrame(correct);
      });
      const timer = window.setTimeout(() => stop?.(), SETTLE_MS);
      const cancelOnUserScroll = () => stop?.();
      main.addEventListener("wheel", cancelOnUserScroll, { passive: true });
      main.addEventListener("touchmove", cancelOnUserScroll, { passive: true });

      stop = () => {
        ro.disconnect();
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
        main.removeEventListener("wheel", cancelOnUserScroll);
        main.removeEventListener("touchmove", cancelOnUserScroll);
        stop = null;
      };
    };

    const inScope = (el: Element) =>
      main.contains(el) && !el.closest('[role="dialog"],[aria-modal="true"]');

    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.(TRIGGER);
      if (el && inScope(el)) anchor(el);
    };
    const onChange = (e: Event) => {
      const el = e.target;
      if (el instanceof HTMLSelectElement && inScope(el)) anchor(el);
    };
    const onScroll = () => {
      if (spacer && main.scrollTop + main.clientHeight <= main.scrollHeight - spacer) {
        setSpacer(0);
      }
    };

    main.addEventListener("click", onClick, true);
    main.addEventListener("change", onChange, true);
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      stop?.();
      setSpacer(0);
      main.removeEventListener("click", onClick, true);
      main.removeEventListener("change", onChange, true);
      main.removeEventListener("scroll", onScroll);
    };
  }, [mainRef, contentRef, spacerRef, pathname]);
}
