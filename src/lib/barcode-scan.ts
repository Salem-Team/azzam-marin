/**
 * Camera / photo barcode decoding (browser only).
 *
 * Uses the native `BarcodeDetector` when the browser ships one (Chrome on
 * macOS / Android / ChromeOS) and falls back to `@zxing/library` (pure JS,
 * loaded on demand, works offline) everywhere else.
 */

export type BarcodeSource = HTMLVideoElement | HTMLCanvasElement | ImageBitmap;

export type FrameDecoder = (source: BarcodeSource) => Promise<string | null>;

interface NativeDetectedBarcode {
  rawValue: string;
}

interface NativeBarcodeDetector {
  detect(source: CanvasImageSource | ImageBitmap): Promise<NativeDetectedBarcode[]>;
}

interface NativeBarcodeDetectorCtor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

const NATIVE_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "code_93",
  "itf",
  "codabar",
  "qr_code",
  "data_matrix",
];

/** Max side used when copying frames to the zxing canvas (speed vs. detail). */
const MAX_DECODE_SIDE = 1280;

function sourceSize(source: BarcodeSource): { w: number; h: number } {
  if (typeof HTMLVideoElement !== "undefined" && source instanceof HTMLVideoElement) {
    return { w: source.videoWidth, h: source.videoHeight };
  }
  return { w: source.width, h: source.height };
}

async function createNativeDecoder(): Promise<FrameDecoder | null> {
  const Ctor = (globalThis as { BarcodeDetector?: NativeBarcodeDetectorCtor }).BarcodeDetector;
  if (!Ctor) return null;
  try {
    const supported = (await Ctor.getSupportedFormats?.()) ?? NATIVE_FORMATS;
    const formats = NATIVE_FORMATS.filter((f) => supported.includes(f));
    if (formats.length === 0) return null;
    const detector = new Ctor({ formats });
    return async (source) => {
      const { w, h } = sourceSize(source);
      if (!w || !h) return null;
      const hits = await detector.detect(source);
      const value = hits.find((b) => b.rawValue?.trim())?.rawValue.trim();
      return value || null;
    };
  } catch {
    return null;
  }
}

async function createZxingDecoder(): Promise<FrameDecoder> {
  const zx = await import("@zxing/library");
  const hints = new Map<unknown, unknown>();
  hints.set(zx.DecodeHintType.POSSIBLE_FORMATS, [
    zx.BarcodeFormat.EAN_13,
    zx.BarcodeFormat.EAN_8,
    zx.BarcodeFormat.UPC_A,
    zx.BarcodeFormat.UPC_E,
    zx.BarcodeFormat.CODE_128,
    zx.BarcodeFormat.CODE_39,
    zx.BarcodeFormat.CODE_93,
    zx.BarcodeFormat.ITF,
    zx.BarcodeFormat.CODABAR,
    zx.BarcodeFormat.QR_CODE,
    zx.BarcodeFormat.DATA_MATRIX,
  ]);
  hints.set(zx.DecodeHintType.TRY_HARDER, true);
  const reader = new zx.MultiFormatReader();
  reader.setHints(hints as Map<never, never>);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  return async (source) => {
    if (!ctx) return null;
    const { w, h } = sourceSize(source);
    if (!w || !h) return null;
    const scale = Math.min(1, MAX_DECODE_SIDE / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    try {
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const gray = new Uint8ClampedArray(canvas.width * canvas.height);
      for (let i = 0, p = 0; i < gray.length; i += 1, p += 4) {
        gray[i] = (data[p] * 306 + data[p + 1] * 601 + data[p + 2] * 117) >> 10;
      }
      const luminance = new zx.RGBLuminanceSource(gray, canvas.width, canvas.height);
      const bitmap = new zx.BinaryBitmap(new zx.HybridBinarizer(luminance));
      const text = reader.decodeWithState(bitmap).getText().trim();
      return text || null;
    } catch {
      return null;
    } finally {
      reader.reset();
    }
  };
}

let decoderPromise: Promise<FrameDecoder> | null = null;

/** Shared decoder — native when available, zxing otherwise. */
export function getBarcodeDecoder(): Promise<FrameDecoder> {
  if (!decoderPromise) {
    decoderPromise = (async () => {
      const native = await createNativeDecoder();
      if (!native) return createZxingDecoder();
      // Native detectors can miss formats on some platforms — try zxing too.
      let zxing: FrameDecoder | null = null;
      const combined: FrameDecoder = async (source) => {
        const hit = await native(source).catch(() => null);
        if (hit) return hit;
        if (!(typeof HTMLVideoElement !== "undefined" && source instanceof HTMLVideoElement)) {
          zxing ??= await createZxingDecoder();
          return zxing(source);
        }
        return null;
      };
      return combined;
    })().catch((err) => {
      decoderPromise = null;
      throw err;
    });
  }
  return decoderPromise;
}

/** Decode a still photo (file picker / mobile capture). */
export async function decodeBarcodeFromFile(file: File): Promise<string | null> {
  const decode = await getBarcodeDecoder();
  const bitmap = await createImageBitmap(file);
  try {
    return await decode(bitmap);
  } finally {
    bitmap.close();
  }
}

export type CameraSupport = "ok" | "insecure" | "unsupported";

export function cameraSupport(): CameraSupport {
  if (typeof window === "undefined") return "unsupported";
  if (!window.isSecureContext) return "insecure";
  if (!navigator.mediaDevices?.getUserMedia) return "unsupported";
  return "ok";
}

export type CameraErrorKind = "denied" | "notFound" | "busy" | "unknown";

export function classifyCameraError(err: unknown): CameraErrorKind {
  const name = (err as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "notFound";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "unknown";
}
