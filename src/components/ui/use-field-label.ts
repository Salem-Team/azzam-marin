"use client";

import { useId, useLayoutEffect, useRef } from "react";

/** Text-like controls a field caption should name (checkboxes and file inputs carry their own labels). */
const NAMEABLE =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea, select, [role="combobox"]';

/**
 * Links a form field's visible caption to its control.
 *
 * Many form `Field` wrappers render the caption as a `<span>` beside an
 * arbitrary child control, so screen readers announced the control with no
 * name (A11Y-03). Callers put `labelId` on the caption and `fieldRef` on the
 * wrapper; the first nameable control inside gets `aria-labelledby` unless it
 * already has its own name (aria-label, aria-labelledby, a `<label>`). Watches
 * the subtree so controls that mount later are linked too.
 */
export function useFieldLabel<T extends HTMLElement = HTMLDivElement>() {
  const labelId = useId();
  const fieldRef = useRef<T>(null);

  useLayoutEffect(() => {
    const root = fieldRef.current;
    if (!root) return;
    const link = () => linkFieldControl(root, labelId);
    link();
    const observer = new MutationObserver(link);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [labelId]);

  return { fieldRef, labelId };
}

/** Exported for tests: applies the linking rule to one field root. */
export function linkFieldControl(root: HTMLElement, labelId: string): HTMLElement | null {
  const control = root.querySelector<HTMLElement>(NAMEABLE);
  if (!control) return null;
  if (control.hasAttribute("aria-label") || control.hasAttribute("aria-labelledby")) return null;
  if (control.closest("label")) return null;
  const id = control.getAttribute("id");
  if (id && root.ownerDocument.querySelector(`label[for="${id.replace(/"/g, '\\"')}"]`)) return null;
  control.setAttribute("aria-labelledby", labelId);
  return control;
}
