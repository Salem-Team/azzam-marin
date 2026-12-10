/**
 * Code 128 (subset B) → SVG barcode. No npm dependency.
 * Encodes printable ASCII so invoice numbers like PI-2026-0001 scan cleanly.
 */

/** Bar/space width patterns for Code 128 symbols 0–106 (6 modules each + stop). */
const PATTERNS: readonly string[] = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112",
];

const START_B = 104;
const STOP = 106;

function codeForChar(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code < 32 || code > 127) {
    throw new Error(`barcode-unsupported-char:${ch}`);
  }
  return code - 32;
}

/** Sanitize to Code 128B-safe ASCII (invoice numbers stay intact). */
export function barcodePayload(value: string): string {
  const raw = value.trim();
  if (!raw) return "AZZAM";
  // Keep letters, digits, dash, slash, underscore, dot, space.
  const cleaned = raw.replace(/[^\x20-\x7E]/g, "-").slice(0, 48);
  return cleaned || "AZZAM";
}

function encodeModules(text: string): number[] {
  const payload = barcodePayload(text);
  const codes: number[] = [START_B];
  let checksum = START_B;
  for (let i = 0; i < payload.length; i += 1) {
    const c = codeForChar(payload[i]!);
    codes.push(c);
    checksum += c * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(STOP);
  return codes;
}

export type BarcodeSvgOptions = {
  /** Module (bar unit) width in px. */
  moduleWidth?: number;
  height?: number;
  /** Include human-readable text under bars. */
  showText?: boolean;
};

/**
 * Build an inline SVG Code 128 barcode for print/PDF HTML.
 */
export function buildCode128Svg(
  value: string,
  options: BarcodeSvgOptions = {},
): string {
  const moduleWidth = options.moduleWidth ?? 1.6;
  const barHeight = options.height ?? 48;
  const showText = options.showText !== false;
  const payload = barcodePayload(value);
  const codes = encodeModules(payload);

  let x = 0;
  const rects: string[] = [];
  for (const code of codes) {
    const pattern = PATTERNS[code];
    if (!pattern) continue;
    let bar = true;
    for (const digit of pattern) {
      const w = Number(digit) * moduleWidth;
      if (bar) {
        rects.push(
          `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${barHeight}" fill="#012652"/>`,
        );
      }
      x += w;
      bar = !bar;
    }
  }

  const textH = showText ? 16 : 0;
  const padX = 8;
  const width = x + padX * 2;
  const height = barHeight + textH + 6;
  const textY = barHeight + 14;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width.toFixed(0)}" height="${height}" viewBox="0 0 ${width.toFixed(2)} ${height}" role="img" aria-label="${escapeXml(payload)}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <g transform="translate(${padX}, 4)">
    ${rects.join("\n    ")}
  </g>
  ${
    showText
      ? `<text x="50%" y="${textY}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" font-weight="600" fill="#012652" direction="ltr">${escapeXml(payload)}</text>`
      : ""
  }
</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
