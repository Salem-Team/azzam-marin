/**
 * ESC/POS command builder for thermal receipt printers (CR-HW-01, client-approved 2026-12-13).
 *
 * Text is printed as a raster image (GS v 0) so Arabic shaping and RTL come from the
 * browser's own text engine — thermal printers have no reliable Arabic code page.
 * Pure functions only: no DOM, no device access (see printer-transport.ts).
 */

export type PaperWidth = 58 | 80;

/** Printable dots per line at 203 dpi. */
export const PAPER_DOTS: Record<PaperWidth, number> = { 58: 384, 80: 576 };

export const ESC_INIT = [0x1b, 0x40];
const ALIGN = { left: [0x1b, 0x61, 0], center: [0x1b, 0x61, 1] } as const;
/** Feed n lines then partial cut. */
export const CUT = [0x1d, 0x56, 66, 3];
/** Pulse the cash-drawer pin 2 (most drawers). */
export const DRAWER_KICK = [0x1b, 0x70, 0, 25, 250];

export interface MonoRaster {
  width: number;
  height: number;
  bytesPerRow: number;
  /** 1 bit per dot, MSB first, 1 = black. */
  data: Uint8Array;
}

/** RGBA pixels → 1-bit raster (luminance threshold; transparent counts as white). */
export function toMonoRaster(rgba: ArrayLike<number>, width: number, height: number, threshold = 160): MonoRaster {
  const bytesPerRow = Math.ceil(width / 8);
  const data = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3]! / 255;
      const lum = (0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!) * a + 255 * (1 - a);
      if (lum < threshold) data[y * bytesPerRow + (x >> 3)]! |= 0x80 >> (x & 7);
    }
  }
  return { width, height, bytesPerRow, data };
}

/** Drop blank rows at the bottom (canvas is measured generously). */
export function trimRaster(r: MonoRaster): MonoRaster {
  let h = r.height;
  outer: while (h > 0) {
    const row = (h - 1) * r.bytesPerRow;
    for (let i = 0; i < r.bytesPerRow; i++) if (r.data[row + i]) break outer;
    h--;
  }
  return { ...r, height: h, data: r.data.slice(0, h * r.bytesPerRow) };
}

/** GS v 0 in bands — many printers cap one image command at ~255 rows / small buffers. */
export function rasterCommands(r: MonoRaster, band = 128): number[] {
  const out: number[] = [];
  for (let y0 = 0; y0 < r.height; y0 += band) {
    const rows = Math.min(band, r.height - y0);
    out.push(0x1d, 0x76, 0x30, 0, r.bytesPerRow & 0xff, r.bytesPerRow >> 8, rows & 0xff, rows >> 8);
    const start = y0 * r.bytesPerRow;
    for (let i = 0; i < rows * r.bytesPerRow; i++) out.push(r.data[start + i]!);
  }
  return out;
}

/** Native CODE128 (subset B) with human-readable text under it, centred. */
export function code128Commands(code: string): number[] {
  const ascii = [...code].filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 127).join("").slice(0, 40);
  if (!ascii) return [];
  const data = [0x7b, 0x42, ...[...ascii].map((c) => c.charCodeAt(0))];
  return [
    ...ALIGN.center,
    0x1d, 0x48, 2, // HRI below
    0x1d, 0x68, 60, // height
    0x1d, 0x77, 2, // module width
    0x1d, 0x6b, 73, data.length, ...data,
    0x0a,
    ...ALIGN.left,
  ];
}

export interface EscPosJob {
  raster: MonoRaster;
  barcode?: string | null;
  cut?: boolean;
  drawer?: boolean;
}

export function buildEscPosJob(job: EscPosJob): Uint8Array {
  const bytes: number[] = [...ESC_INIT, ...ALIGN.left];
  if (job.drawer) bytes.push(...DRAWER_KICK);
  bytes.push(...rasterCommands(job.raster));
  if (job.barcode) bytes.push(...code128Commands(job.barcode));
  bytes.push(0x1b, 0x64, 4); // feed 4 lines
  if (job.cut) bytes.push(...CUT);
  return Uint8Array.from(bytes);
}

/** Drawer only (no paper) — e.g. "open drawer" button. */
export function buildDrawerKick(): Uint8Array {
  return Uint8Array.from([...ESC_INIT, ...DRAWER_KICK]);
}
