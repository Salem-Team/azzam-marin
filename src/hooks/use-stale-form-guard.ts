"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  captureRecordSnapshot,
  captureStorageSnapshot,
  subscribeEntityKey,
} from "@/lib/cross-tab-sync";
import {
  createStaleFormTracker,
  type StaleFormTracker,
} from "@/lib/stale-form-tracker";

/**
 * What a form guards against concurrent changes from other tabs:
 * - `{ recordId: id }` — editing an existing record: stale only when THAT
 *   record changed in another tab (other records never conflict);
 * - `{ recordId: null }` — creating a new record: nothing to conflict with;
 * - `"whole-key"` — any change to the storage key while editing (legacy).
 */
export type StaleFormTarget = { recordId: string | null } | "whole-key";

function snapshotReader(
  storageKey: string,
  target: StaleFormTarget,
): () => string | null {
  if (target === "whole-key") return () => captureStorageSnapshot(storageKey);
  const { recordId } = target;
  if (recordId == null) return () => null;
  return () => captureRecordSnapshot(storageKey, recordId);
}

/**
 * Warn when another tab changes what this form is editing while it is dirty.
 * This tab's own saves never count as a conflict (AM-10).
 * Does not discard unsaved input — caller decides how to reconcile.
 */
export function useStaleFormGuard(
  storageKey: string,
  dirty: boolean,
  target: StaleFormTarget = "whole-key",
) {
  const targetKey =
    target === "whole-key" ? "whole-key" : `record:${target.recordId ?? ""}`;
  const trackerRef = useRef<{ key: string; tracker: StaleFormTracker } | null>(
    null,
  );
  const [externalUpdate, setExternalUpdate] = useState(false);

  const tracker = useCallback((): StaleFormTracker => {
    const key = `${storageKey}|${targetKey}`;
    if (!trackerRef.current || trackerRef.current.key !== key) {
      const t: StaleFormTarget =
        targetKey === "whole-key"
          ? "whole-key"
          : { recordId: targetKey.slice("record:".length) || null };
      trackerRef.current = {
        key,
        tracker: createStaleFormTracker(snapshotReader(storageKey, t)),
      };
    }
    return trackerRef.current.tracker;
  }, [storageKey, targetKey]);

  // Baseline = storage when editing starts (or the edited record changes),
  // so earlier own writes are ignored.
  useEffect(() => {
    if (dirty) tracker().beginEditing();
  }, [dirty, tracker]);

  useEffect(() => {
    return subscribeEntityKey(storageKey, () => {
      setExternalUpdate(tracker().onExternalWrite(dirty));
    });
  }, [storageKey, dirty, tracker]);

  const acknowledgeExternal = useCallback(() => {
    tracker().acknowledge();
    setExternalUpdate(false);
  }, [tracker]);

  const isStaleForSave = useCallback(() => tracker().isStale(), [tracker]);

  return {
    externalUpdate,
    acknowledgeExternal,
    isStaleForSave,
    refreshSnapshot: acknowledgeExternal,
  };
}
