"use client";

/**
 * Direct device access from the browser (CR-HW-01, client-approved 2026-12-13):
 * WebUSB for USB thermal printers, Web Serial for serial / virtual-COM printers and scanners.
 * Chrome / Edge on desktop over HTTPS (or localhost) only. Pairing needs a user click;
 * afterwards the browser remembers the permission and getDevices()/getPorts() reconnect.
 */

export type DeviceKind = "usb" | "serial";

export interface PairedDevice {
  kind: DeviceKind;
  vendorId: number | null;
  productId: number | null;
  name: string;
}

// ── Minimal WebUSB / Web Serial typings (not in TS DOM lib) ─────────────────
interface UsbEndpoint {
  endpointNumber: number;
  direction: "in" | "out";
  type: "bulk" | "interrupt" | "isochronous";
}
interface UsbAlternate {
  interfaceClass: number;
  endpoints: UsbEndpoint[];
}
interface UsbInterface {
  interfaceNumber: number;
  alternate: UsbAlternate;
  claimed: boolean;
}
interface UsbDevice {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  opened: boolean;
  configuration: { interfaces: UsbInterface[] } | null;
  open(): Promise<void>;
  selectConfiguration(v: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  transferOut(ep: number, data: BufferSource): Promise<{ status: string }>;
}
interface Usb {
  requestDevice(o: { filters: unknown[] }): Promise<UsbDevice>;
  getDevices(): Promise<UsbDevice[]>;
}
interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo(): { usbVendorId?: number; usbProductId?: number };
}
interface SerialLike {
  requestPort(o?: unknown): Promise<SerialPortLike>;
  getPorts(): Promise<SerialPortLike[]>;
}

function nav(): { usb?: Usb; serial?: SerialLike } {
  return typeof navigator === "undefined" ? {} : (navigator as unknown as { usb?: Usb; serial?: SerialLike });
}

export type DirectSupport = "ok" | "unsupported" | "insecure";

export function directSupport(kind: DeviceKind): DirectSupport {
  if (typeof window === "undefined") return "unsupported";
  if (!window.isSecureContext) return "insecure";
  const n = nav();
  return (kind === "usb" ? n.usb : n.serial) ? "ok" : "unsupported";
}

const hex = (n: number | null | undefined) => (n == null ? "" : n.toString(16).padStart(4, "0"));

function usbName(d: UsbDevice): string {
  return [d.manufacturerName, d.productName].filter(Boolean).join(" ") || `USB ${hex(d.vendorId)}:${hex(d.productId)}`;
}

/** Opens the browser's device chooser. Must run inside a click handler. */
export async function pairDevice(kind: DeviceKind): Promise<PairedDevice> {
  const n = nav();
  if (kind === "usb") {
    if (!n.usb) throw new Error("unsupported");
    const d = await n.usb.requestDevice({ filters: [] });
    return { kind, vendorId: d.vendorId, productId: d.productId, name: usbName(d) };
  }
  if (!n.serial) throw new Error("unsupported");
  const p = await n.serial.requestPort();
  const info = p.getInfo();
  return {
    kind,
    vendorId: info.usbVendorId ?? null,
    productId: info.usbProductId ?? null,
    name: info.usbVendorId != null ? `Serial ${hex(info.usbVendorId)}:${hex(info.usbProductId)}` : "Serial port",
  };
}

async function findUsb(ref: PairedDevice): Promise<UsbDevice | null> {
  const list = (await nav().usb?.getDevices()) ?? [];
  return list.find((d) => d.vendorId === ref.vendorId && d.productId === ref.productId) ?? (list.length === 1 ? list[0]! : null);
}

async function findSerial(ref: PairedDevice): Promise<SerialPortLike | null> {
  const list = (await nav().serial?.getPorts()) ?? [];
  const match = list.find((p) => {
    const i = p.getInfo();
    return (i.usbVendorId ?? null) === ref.vendorId && (i.usbProductId ?? null) === ref.productId;
  });
  return match ?? (list.length === 1 ? list[0]! : null);
}

/** Is the paired device still permitted and plugged in? (no prompt) */
export async function isDeviceAvailable(ref: PairedDevice | null): Promise<boolean> {
  if (!ref || directSupport(ref.kind) !== "ok") return false;
  try {
    return Boolean(ref.kind === "usb" ? await findUsb(ref) : await findSerial(ref));
  } catch {
    return false;
  }
}

const usbOut = new WeakMap<UsbDevice, number>();

async function openUsb(d: UsbDevice): Promise<number> {
  if (!d.opened) await d.open();
  if (!d.configuration) await d.selectConfiguration(1);
  const cached = usbOut.get(d);
  if (cached != null) return cached;
  const ifaces = d.configuration?.interfaces ?? [];
  // Prefer the printer class (7), else any interface with a bulk OUT endpoint.
  const pick =
    ifaces.find((i) => i.alternate.interfaceClass === 7 && i.alternate.endpoints.some((e) => e.direction === "out" && e.type === "bulk")) ??
    ifaces.find((i) => i.alternate.endpoints.some((e) => e.direction === "out" && e.type === "bulk"));
  if (!pick) throw new Error("no-endpoint");
  if (!pick.claimed) await d.claimInterface(pick.interfaceNumber);
  const ep = pick.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk")!.endpointNumber;
  usbOut.set(d, ep);
  return ep;
}

const serialOpen = new WeakSet<SerialPortLike>();

async function openSerial(p: SerialPortLike, baudRate: number): Promise<void> {
  if (serialOpen.has(p) && p.writable) return;
  if (!p.writable) await p.open({ baudRate });
  serialOpen.add(p);
}

/** Send raw bytes to the paired printer. Throws "not-found" / "no-endpoint" / browser errors. */
export async function sendBytes(ref: PairedDevice, bytes: Uint8Array, baudRate = 9600): Promise<void> {
  if (directSupport(ref.kind) !== "ok") throw new Error("unsupported");
  if (ref.kind === "usb") {
    const d = await findUsb(ref);
    if (!d) throw new Error("not-found");
    const ep = await openUsb(d);
    for (let i = 0; i < bytes.length; i += 4096) {
      const r = await d.transferOut(ep, bytes.slice(i, i + 4096));
      if (r.status !== "ok") throw new Error(`usb-${r.status}`);
    }
    return;
  }
  const p = await findSerial(ref);
  if (!p) throw new Error("not-found");
  await openSerial(p, baudRate);
  const w = p.writable!.getWriter();
  try {
    await w.write(bytes);
  } finally {
    w.releaseLock();
  }
}

/** Read lines from a serial scanner until `signal` aborts. */
export async function readSerialText(
  ref: PairedDevice,
  baudRate: number,
  onText: (chunk: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const p = await findSerial(ref);
  if (!p) throw new Error("not-found");
  if (!p.readable) await p.open({ baudRate });
  const decoder = new TextDecoder();
  while (p.readable && !signal.aborted) {
    const reader = p.readable.getReader();
    const stop = () => void reader.cancel().catch(() => undefined);
    signal.addEventListener("abort", stop, { once: true });
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) onText(decoder.decode(value, { stream: true }));
      }
    } finally {
      signal.removeEventListener("abort", stop);
      reader.releaseLock();
    }
  }
}

/** Short reason for a failed direct print, as an i18n key suffix. */
export function deviceErrorKey(err: unknown): "unsupported" | "insecure" | "notFound" | "denied" | "busy" | "unknown" {
  const msg = err instanceof Error ? `${err.name}:${err.message}` : String(err);
  if (/unsupported/.test(msg)) return "unsupported";
  if (/insecure/.test(msg)) return "insecure";
  if (/not-found|NotFoundError/.test(msg)) return "notFound";
  if (/SecurityError|NotAllowedError/.test(msg)) return "denied";
  if (/NetworkError|InvalidStateError|claim|busy|Access denied/i.test(msg)) return "busy";
  return "unknown";
}
