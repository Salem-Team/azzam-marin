/**
 * Blocks a second click from posting the same mutation twice.
 * The lock stays held briefly after release so the next event
 * cannot run before React re-renders the cleared form.
 */
export function createSubmitLock(releaseMs = 500) {
  let held = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  return {
    tryAcquire(): boolean {
      if (held) return false;
      held = true;
      return true;
    },
    release(onReleased?: () => void) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        held = false;
        timer = undefined;
        onReleased?.();
      }, releaseMs);
    },
  };
}
