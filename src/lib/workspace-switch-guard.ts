/**
 * Decides how a tab reacts when another tab switches the storage workspace
 * (real ↔ demo) or restores a backup. The page's storage is already refused
 * (see storage-workspace.ts), so nothing can be written to the wrong
 * workspace; the only question is whether reloading now would silently
 * discard what the user is typing.
 */

/** Minimal DOM surface, so the rule is testable without a browser. */
export interface EditingSurface {
  querySelectorAll(selector: string): ArrayLike<unknown>;
  activeElement: unknown;
}

const EDITABLE =
  'input:not([type="hidden"]):not([type="search"]):not([readonly]), textarea:not([readonly]), select, [contenteditable="true"]';

function isEditableElement(el: unknown): boolean {
  if (!el || typeof el !== "object") return false;
  const node = el as {
    tagName?: string;
    type?: string;
    readOnly?: boolean;
    isContentEditable?: boolean;
  };
  if (node.isContentEditable) return true;
  const tag = (node.tagName ?? "").toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return !node.readOnly;
  if (tag === "INPUT") {
    return !node.readOnly && node.type !== "hidden" && node.type !== "search";
  }
  return false;
}

/**
 * True when a reload could lose input: an open dialog holds form fields
 * (every ERP editor is a dialog/drawer), or the user is typing in a field.
 */
export function hasEditingInProgress(surface: EditingSurface): boolean {
  const open = surface.querySelectorAll(
    `[role="dialog"] :is(${EDITABLE}), [role="alertdialog"] :is(${EDITABLE})`,
  );
  if (open.length > 0) return true;
  return isEditableElement(surface.activeElement);
}

export type WorkspaceSwitchAction = "reload" | "hold";

export function workspaceSwitchAction(surface: EditingSurface): WorkspaceSwitchAction {
  return hasEditingInProgress(surface) ? "hold" : "reload";
}
