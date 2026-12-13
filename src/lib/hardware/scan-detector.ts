/**
 * Keyboard-wedge barcode scanner detection (CR-HW-01).
 * A scanner "types" a whole code in a burst (≈5–30 ms per key) and ends with Enter;
 * people type far slower. Pure state machine — the DOM listener lives in the bridge.
 */

export interface WedgeDetectorOptions {
  /** Max gap between two keys of one burst. */
  maxGapMs?: number;
  /** Shortest code accepted as a scan. */
  minLength?: number;
}

export type WedgeResult = { kind: "none" } | { kind: "scan"; code: string };

export function createWedgeDetector(opts: WedgeDetectorOptions = {}) {
  const maxGap = opts.maxGapMs ?? 50;
  const minLength = opts.minLength ?? 4;
  let buf = "";
  let last = -Infinity;
  return {
    /** Feed one keydown. `key` is KeyboardEvent.key; `t` a monotonic ms timestamp. */
    key(key: string, t: number): WedgeResult {
      const gap = t - last;
      last = t;
      if (key === "Enter") {
        const code = buf;
        buf = "";
        return code.length >= minLength && gap <= maxGap * 3 ? { kind: "scan", code } : { kind: "none" };
      }
      if (key === "Shift") return { kind: "none" };
      if (key.length !== 1) {
        buf = "";
        return { kind: "none" };
      }
      // Only the current fast burst is kept: a slow key starts over.
      if (gap > maxGap) buf = "";
      buf += key;
      return { kind: "none" };
    },
    reset() {
      buf = "";
      last = -Infinity;
    },
  };
}

/** Split serial-scanner text into codes (CR / LF / CRLF terminated). */
export function splitSerialCodes(pending: string, chunk: string): { codes: string[]; rest: string } {
  const parts = (pending + chunk).split(/\r\n|\r|\n/);
  const rest = parts.pop() ?? "";
  return { codes: parts.map((p) => p.trim()).filter(Boolean), rest };
}
