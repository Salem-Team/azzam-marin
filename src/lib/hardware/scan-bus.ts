"use client";

/**
 * Where a hardware scan goes (CR-HW-01). The newest registered handler wins — an open
 * invoice / permit form registers on mount, so scans land in it; the shell's fallback
 * handler sits at the bottom. A handler returns false to pass the scan down.
 */

import { useEffect, useRef } from "react";

export type ScanHandler = (code: string) => boolean | void;

const stack: { id: number; fn: ScanHandler }[] = [];
let seq = 0;

export function pushScanHandler(fn: ScanHandler): () => void {
  const id = ++seq;
  stack.push({ id, fn });
  return () => {
    const i = stack.findIndex((h) => h.id === id);
    if (i >= 0) stack.splice(i, 1);
  };
}

export function dispatchScan(code: string): boolean {
  const c = code.trim();
  if (!c) return false;
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i]!.fn(c) !== false) return true;
  }
  return false;
}

export function scanHandlerCount(): number {
  return stack.length;
}

/** Register while mounted (and `enabled`). The latest `handler` is always used. */
export function useScanHandler(handler: ScanHandler, enabled = true): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    return pushScanHandler((code) => ref.current(code));
  }, [enabled]);
}

export function __resetScanBusForTests(): void {
  stack.length = 0;
}
