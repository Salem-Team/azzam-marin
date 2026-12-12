"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

import { cn } from "@/lib/cn";

interface RecordCardLinkProps {
  href: string;
  label: string;
  className?: string;
  children: ReactNode;
}

/** Whole-card / mobile-list link to a record details page. */
export function RecordCardLink({
  href,
  label,
  className,
  children,
}: RecordCardLinkProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "am-record-row block cursor-pointer outline-none am-transition-colors",
        "hover:bg-[var(--am-surface-page)]",
        "focus-visible:bg-[var(--am-surface-page)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]",
        className,
      )}
    >
      {children}
    </Link>
  );
}

interface RecordTableRowProps {
  className?: string;
  children: ReactNode;
}

/** Controls inside a row that keep their own click behaviour. */
const ROW_IGNORE_SELECTOR =
  "a,button,input,select,textarea,label,summary,[role=button],[role=checkbox],[role=menuitem],[role=switch],[role=tab],[contenteditable=true],[data-row-ignore]";

/**
 * FE-01: the stretched link's overlay was confined to the first cell (that
 * cell is `position: relative` in most lists), so clicks elsewhere on a
 * `cursor:pointer` row did nothing. Forward any plain row click to the row's
 * record link — modifier keys pass through (Ctrl/⌘-click opens a new tab).
 */
function forwardRowClick(event: MouseEvent<HTMLTableRowElement>): void {
  if (event.defaultPrevented || event.button !== 0) return;
  const target = event.target as Element | null;
  if (!target || target.closest(ROW_IGNORE_SELECTOR)) return;
  // Selecting text in a cell must not navigate away.
  if (typeof window !== "undefined" && window.getSelection()?.toString()) return;
  const link = event.currentTarget.querySelector<HTMLAnchorElement>("a.am-stretched-link");
  if (!link) return;
  link.dispatchEvent(
    new globalThis.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
    }),
  );
}

/**
 * Navigable table row chrome. Place a `StretchedRecordLink` in one cell so the
 * entire row is clickable / keyboard-activatable without nested buttons.
 * Independent controls must use `relative z-[2]` + `data-row-ignore`.
 */
export function RecordTableRow({ className, children }: RecordTableRowProps) {
  return (
    <tr
      onClick={forwardRowClick}
      className={cn(
        "am-record-row relative border-t border-[var(--am-border-default)]",
        "am-transition-colors hover:bg-[var(--am-surface-page)]",
        "focus-within:bg-[var(--am-surface-page)]",
        className,
      )}
    >
      {children}
    </tr>
  );
}

interface StretchedRecordLinkProps {
  href: string;
  label: string;
  className?: string;
  children: ReactNode;
}

/**
 * Semantic link that stretches across a `position: relative` `.am-record-row`.
 */
export function StretchedRecordLink({
  href,
  label,
  className,
  children,
}: StretchedRecordLinkProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "am-stretched-link outline-none",
        "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]",
        className,
      )}
    >
      {children}
    </Link>
  );
}
