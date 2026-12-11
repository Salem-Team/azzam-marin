"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, ImageUp, RefreshCw, ScanBarcode, SwitchCamera } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { tbs } from "@/i18n/barcode-scan";
import {
  cameraSupport,
  classifyCameraError,
  decodeBarcodeFromFile,
  getBarcodeDecoder,
  type CameraErrorKind,
} from "@/lib/barcode-scan";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

/** `data-am-modal` value — outside-click handlers must ignore this subtree. */
export const BARCODE_SCANNER_SCOPE = "barcode-scanner";

/** True when a pointer target sits inside an open barcode scanner dialog. */
export function isInsideBarcodeScanner(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(`[data-am-modal="${BARCODE_SCANNER_SCOPE}"]`) !== null
  );
}

const SCAN_INTERVAL_MS = 120;

type ScanStatus =
  | { kind: "starting" }
  | { kind: "live" }
  | { kind: "photo" }
  | { kind: "error"; reason: CameraErrorKind | "insecure" | "unsupported" | "photoFail" };

function feedback() {
  try {
    navigator.vibrate?.(60);
  } catch {
    /* optional */
  }
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 1320;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    osc.onended = () => void ctx.close();
  } catch {
    /* optional */
  }
}

interface BarcodeScannerDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called once with the decoded value; the dialog closes itself afterwards. */
  onDetected: (code: string) => void;
  title?: string;
}

export function BarcodeScannerDialog({ open, onClose, onDetected, title }: BarcodeScannerDialogProps) {
  if (!open) return null;
  return <ScannerBody onClose={onClose} onDetected={onDetected} title={title} />;
}

function ScannerBody({
  onClose,
  onDetected,
  title,
}: Omit<BarcodeScannerDialogProps, "open">) {
  const { locale } = useLocale();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef(false);
  const support = cameraSupport();
  const [status, setStatus] = useState<ScanStatus>(() =>
    support === "ok" ? { kind: "starting" } : { kind: "error", reason: support },
  );
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  function finish(code: string) {
    if (doneRef.current) return;
    doneRef.current = true;
    feedback();
    onDetected(code);
    onClose();
  }

  useEffect(() => {
    if (support !== "ok") return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    const videoEl = videoRef.current;

    async function start() {
      setStatus({ kind: "starting" });
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (cancelled) return;
        if (!videoEl) return;
        videoEl.srcObject = stream;
        await videoEl.play().catch(() => undefined);
        if (cancelled) return;
        setStatus({ kind: "live" });

        navigator.mediaDevices
          .enumerateDevices()
          .then((all) => {
            if (!cancelled) setDevices(all.filter((d) => d.kind === "videoinput"));
          })
          .catch(() => undefined);

        const decode = await getBarcodeDecoder();
        const tick = async () => {
          if (cancelled || doneRef.current) return;
          if (videoEl.readyState >= 2) {
            const code = await decode(videoEl).catch(() => null);
            if (cancelled) return;
            if (code) {
              finish(code);
              return;
            }
          }
          timer = window.setTimeout(tick, SCAN_INTERVAL_MS);
        };
        void tick();
      } catch (err) {
        if (!cancelled) setStatus({ kind: "error", reason: classifyCameraError(err) });
      }
    }

    void start();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (videoEl) videoEl.srcObject = null;
    };
    // finish/onDetected are stable for the lifetime of one scan session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [support, deviceId, attempt]);

  function switchCamera() {
    if (devices.length < 2) return;
    const idx = devices.findIndex((d) => d.deviceId === deviceId);
    setDeviceId(devices[(idx + 1) % devices.length].deviceId);
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setStatus({ kind: "photo" });
    try {
      const code = await decodeBarcodeFromFile(file);
      if (code) {
        finish(code);
        return;
      }
    } catch {
      /* fall through */
    }
    setStatus({ kind: "error", reason: "photoFail" });
  }

  const errorText =
    status.kind === "error"
      ? status.reason === "photoFail"
        ? tbs(locale, "bs.photoFail")
        : tbs(locale, `bs.${status.reason}`)
      : null;
  const canRetry =
    status.kind === "error" && support === "ok" && status.reason !== "notFound";

  let overlay: ReactNode = null;
  if (status.kind === "starting" || status.kind === "photo") {
    overlay = (
      <span className="flex flex-col items-center gap-2 text-[13px] font-medium text-white/85">
        <RefreshCw className="size-5 animate-spin" aria-hidden />
        {tbs(locale, status.kind === "photo" ? "bs.photoReading" : "bs.starting")}
      </span>
    );
  } else if (errorText) {
    overlay = (
      <span className="flex max-w-xs flex-col items-center gap-3 px-4 text-center text-[13px] font-medium leading-relaxed text-white">
        <Camera className="size-6 text-white/70" aria-hidden />
        <span role="alert">{errorText}</span>
      </span>
    );
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={title ?? tbs(locale, "bs.title")}
      variant="brand"
      icon={<ScanBarcode className="size-5" aria-hidden />}
      size="md"
      layer={140}
      scope={BARCODE_SCANNER_SCOPE}
      bodyClassName="px-4 py-4 sm:px-5 sm:py-5"
      footer={
        <>
          <button type="button" className="am-btn am-btn--ghost" onClick={onClose}>
            {tbs(locale, "bs.cancel")}
          </button>
          {devices.length > 1 && status.kind === "live" ? (
            <button type="button" className="am-btn am-btn--secondary" onClick={switchCamera}>
              <SwitchCamera className="size-4" aria-hidden />
              {tbs(locale, "bs.switch")}
            </button>
          ) : null}
          {canRetry ? (
            <button
              type="button"
              className="am-btn am-btn--secondary"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCw className="size-4" aria-hidden />
              {tbs(locale, "bs.retry")}
            </button>
          ) : null}
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={() => fileRef.current?.click()}
            disabled={status.kind === "photo"}
          >
            <ImageUp className="size-4" aria-hidden />
            {tbs(locale, "bs.photo")}
          </button>
        </>
      }
    >
      <div
        className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-[var(--am-radius-lg)] bg-[var(--am-navy-950)]"
        dir="ltr"
      >
        <video
          ref={videoRef}
          className={cn(
            "absolute inset-0 size-full object-cover",
            status.kind === "live" ? "opacity-100" : "opacity-0",
          )}
          muted
          playsInline
          autoPlay
        />
        {status.kind === "live" ? (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
            <span className="am-scan-reticle relative h-[42%] w-[78%] rounded-[var(--am-radius-md)]">
              <span className="am-scan-line absolute inset-x-3 h-0.5 rounded-full bg-[var(--am-red-600)]" />
            </span>
          </span>
        ) : null}
        {overlay ? (
          <span className="absolute inset-0 flex items-center justify-center">{overlay}</span>
        ) : null}
      </div>
      <p className="mt-3 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">
        {tbs(locale, "bs.hint")}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void onPhoto(file);
        }}
      />
    </ModalDialog>
  );
}

interface BarcodeScanButtonProps {
  onDetected: (code: string) => void;
  className?: string;
  /** `field` sits inside an input; `toolbar` is a bordered square next to one. */
  variant?: "field" | "toolbar";
  iconClassName?: string;
  disabled?: boolean;
}

/** Camera button that opens the shared scanner and returns the decoded value. */
export function BarcodeScanButton({
  onDetected,
  className,
  variant = "field",
  iconClassName,
  disabled,
}: BarcodeScanButtonProps) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const label = tbs(locale, "bs.open");
  return (
    <>
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex shrink-0 items-center justify-center text-[var(--am-blue-700)] disabled:opacity-50",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--am-focus-ring)]",
          variant === "field" &&
            "size-8 rounded-[var(--am-radius-sm)] hover:bg-[var(--am-blue-100)]",
          variant === "toolbar" &&
            "am-touch-target size-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[var(--am-blue-600)] hover:bg-[var(--am-blue-100)]",
          className,
        )}
      >
        <Camera className={cn("size-4", iconClassName)} aria-hidden />
      </button>
      <BarcodeScannerDialog open={open} onClose={() => setOpen(false)} onDetected={onDetected} />
    </>
  );
}
