/**
 * Product standard: all numerals are Western/Latin (`0–9`), including Arabic UI.
 * Eastern Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits are normalized on input
 * and never used as the display source of truth.
 */

const ARABIC_INDIC = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC = /[\u06F0-\u06F9]/g;
/** Arabic decimal separator → ASCII period. */
const ARABIC_DECIMAL = /\u066B/g;
/** Arabic thousands separator → ASCII comma (display) / stripped for parse. */
const ARABIC_GROUP = /\u066C/g;

const NON_LATIN_DIGIT = /[\u0660-\u0669\u06F0-\u06F9\u066B\u066C]/;

export function hasNonLatinDigits(value: string): boolean {
  return NON_LATIN_DIGIT.test(value);
}

/** Map Eastern/Persian digits + Arabic separators to Latin ASCII. */
export function toLatinDigits(value: string): string {
  if (!value || !hasNonLatinDigits(value)) return value;
  return value
    .replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(ARABIC_DECIMAL, ".")
    .replace(ARABIC_GROUP, ",");
}

/**
 * Normalize a numeric field for storage/parse: Latin digits, ASCII `.` decimal,
 * strip grouping commas/spaces.
 */
export function normalizeNumericInput(value: string): string {
  return toLatinDigits(value)
    .replace(/,/g, "")
    .replace(/\s+/g, "")
    .trim();
}

const SKIP_INPUT_TYPES = new Set([
  "checkbox",
  "radio",
  "file",
  "password",
  "hidden",
  "button",
  "submit",
  "reset",
  "image",
  "color",
  "range",
]);

function shouldNormalizeElement(
  el: EventTarget | null,
): el is HTMLInputElement | HTMLTextAreaElement {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
    return false;
  }
  if (el.readOnly || el.disabled) return false;
  if (el instanceof HTMLInputElement && SKIP_INPUT_TYPES.has(el.type)) {
    return false;
  }
  return true;
}

function setNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor?.set?.call(el, value);
}

/**
 * Install a capture-phase listener that rewrites Eastern/Persian digits to
 * Latin as the user types. Safe for React controlled inputs (native setter +
 * re-dispatched `input`). Returns an unsubscribe function.
 */
export function installLatinDigitsInputGuard(
  root: ParentNode | Document = document,
): () => void {
  function rewrite(el: HTMLInputElement | HTMLTextAreaElement): void {
    const next = toLatinDigits(el.value);
    if (next === el.value) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    setNativeValue(el, next);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    if (start != null && end != null && typeof el.setSelectionRange === "function") {
      try {
        // Keep caret; length delta is 0 for 1:1 digit mapping.
        el.setSelectionRange(start, end);
      } catch {
        /* type=number may throw */
      }
    }
  }

  function onBeforeInput(event: Event): void {
    const e = event as InputEvent;
    if (!shouldNormalizeElement(e.target)) return;
    if (e.isComposing) return;
    if (e.inputType !== "insertText" || !e.data || !hasNonLatinDigits(e.data)) {
      return;
    }
    e.preventDefault();
    const el = e.target;
    const latin = toLatinDigits(e.data);
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const merged =
      el.value.slice(0, start) + latin + el.value.slice(end);
    const normalized = toLatinDigits(merged);
    setNativeValue(el, normalized);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    const caret = start + latin.length;
    if (typeof el.setSelectionRange === "function") {
      try {
        el.setSelectionRange(caret, caret);
      } catch {
        /* type=number */
      }
    }
  }

  function onInput(event: Event): void {
    if (!shouldNormalizeElement(event.target)) return;
    rewrite(event.target);
  }

  function onPaste(event: Event): void {
    const e = event as ClipboardEvent;
    if (!shouldNormalizeElement(e.target)) return;
    const text = e.clipboardData?.getData("text");
    if (!text || !hasNonLatinDigits(text)) return;
    e.preventDefault();
    const el = e.target;
    const latin = toLatinDigits(text);
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const merged = el.value.slice(0, start) + latin + el.value.slice(end);
    setNativeValue(el, toLatinDigits(merged));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    const caret = start + latin.length;
    if (typeof el.setSelectionRange === "function") {
      try {
        el.setSelectionRange(caret, caret);
      } catch {
        /* type=number */
      }
    }
  }

  root.addEventListener("beforeinput", onBeforeInput, true);
  root.addEventListener("input", onInput, true);
  root.addEventListener("paste", onPaste, true);
  return () => {
    root.removeEventListener("beforeinput", onBeforeInput, true);
    root.removeEventListener("input", onInput, true);
    root.removeEventListener("paste", onPaste, true);
  };
}
