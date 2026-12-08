"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  captureStorageSnapshot,
  storageSnapshotChanged,
  subscribeEntityKey,
} from "@/lib/cross-tab-sync";

/**
 * Warn when another tab updates a storage key while this form is dirty.
 * Does not discard unsaved input — caller decides how to reconcile.
 */
export function useStaleFormGuard(storageKey: string, dirty: boolean) {
  const snapshotRef = useRef<string | null>(null);
  const [externalUpdate, setExternalUpdate] = useState(false);

  // Capture baseline when key changes (ref only — no setState in effect).
  useEffect(() => {
    snapshotRef.current = captureStorageSnapshot(storageKey);
  }, [storageKey]);

  useEffect(() => {
    return subscribeEntityKey(storageKey, () => {
      if (!dirty) {
        snapshotRef.current = captureStorageSnapshot(storageKey);
        setExternalUpdate(false);
        return;
      }
      if (storageSnapshotChanged(storageKey, snapshotRef.current)) {
        setExternalUpdate(true);
      }
    });
  }, [storageKey, dirty]);

  const acknowledgeExternal = useCallback(() => {
    snapshotRef.current = captureStorageSnapshot(storageKey);
    setExternalUpdate(false);
  }, [storageKey]);

  const isStaleForSave = useCallback(() => {
    return storageSnapshotChanged(storageKey, snapshotRef.current);
  }, [storageKey]);

  return {
    externalUpdate,
    acknowledgeExternal,
    isStaleForSave,
    refreshSnapshot: acknowledgeExternal,
  };
}
