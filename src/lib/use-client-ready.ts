"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * FE-09: false on the server and during hydration, true once the browser can
 * read localStorage. Every module store reads its data on the client only, so
 * until this is true a page would render from empty stores ("EGP 0",
 * "No records yet"). Switches exactly once per page load, with no hydration
 * mismatch (the server snapshot and the first client render agree).
 */
export function useClientReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
