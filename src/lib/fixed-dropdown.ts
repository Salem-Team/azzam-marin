/** Shared fixed-position dropdown geometry for portaled menus. */

export type FixedDropdownCoords = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "above" | "below";
};

const PANEL_GAP = 4;
const VIEWPORT_PAD = 8;
const ESTIMATED_PANEL_HEIGHT = 280;

export const FIXED_DROPDOWN_Z = 100;

export function computeFixedDropdownCoords(
  trigger: HTMLElement,
  minWidth = 200,
): FixedDropdownCoords {
  const rect = trigger.getBoundingClientRect();
  const width = Math.min(
    Math.max(rect.width, minWidth),
    window.innerWidth - VIEWPORT_PAD * 2,
  );
  let left = rect.left;
  left = Math.min(
    Math.max(left, VIEWPORT_PAD),
    window.innerWidth - width - VIEWPORT_PAD,
  );

  const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_PAD;
  const spaceAbove = rect.top - VIEWPORT_PAD;
  const preferBelow =
    spaceBelow >= Math.min(ESTIMATED_PANEL_HEIGHT, spaceAbove);
  const placement: "above" | "below" =
    preferBelow || spaceBelow >= 160 ? "below" : "above";
  const available = placement === "below" ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(140, Math.min(320, available - PANEL_GAP));

  if (placement === "below") {
    return {
      top: rect.bottom + PANEL_GAP,
      left,
      width,
      maxHeight,
      placement,
    };
  }
  return {
    top: Math.max(VIEWPORT_PAD, rect.top - PANEL_GAP - maxHeight),
    left,
    width,
    maxHeight,
    placement,
  };
}
