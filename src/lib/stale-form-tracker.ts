/**
 * Pure state behind `useStaleFormGuard`.
 *
 * A form is stale only when ANOTHER tab wrote the key while this form was
 * being edited. This tab's own writes (save, post, cancel) never mark it
 * stale: `onExternalWrite` is only called for cross-tab events, and the
 * baseline is re-read whenever editing starts.
 */
export interface StaleFormTracker {
  /** Editing started (form became dirty): take a fresh baseline. */
  beginEditing(): void;
  /** Another tab wrote the key. Returns true when the open form is now stale. */
  onExternalWrite(dirty: boolean): boolean;
  /** User reviewed the external change. */
  acknowledge(): void;
  isStale(): boolean;
}

export function createStaleFormTracker(
  read: () => string | null,
): StaleFormTracker {
  let baseline = read();
  let external = false;
  return {
    beginEditing() {
      baseline = read();
      external = false;
    },
    onExternalWrite(dirty) {
      if (!dirty) {
        baseline = read();
        external = false;
        return false;
      }
      if (read() !== baseline) external = true;
      return external;
    },
    acknowledge() {
      baseline = read();
      external = false;
    },
    isStale() {
      return external;
    },
  };
}
