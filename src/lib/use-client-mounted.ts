"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on SSR and the first client render (matches server HTML).
 * True after mount — safe to read browser-local stores that sync-hydrate.
 */
export function useClientMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
