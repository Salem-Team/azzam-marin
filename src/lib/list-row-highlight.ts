/** Shared list-row highlight class for deep-link query params. */
export const LIST_ROW_HIGHLIGHT_CLASS =
  "border-t border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_12%,transparent)]";

export const LIST_ROW_BASE_CLASS =
  "border-t border-[var(--am-border-default)]";

export function listRowClassName(highlighted: boolean): string {
  return highlighted ? LIST_ROW_HIGHLIGHT_CLASS : LIST_ROW_BASE_CLASS;
}
