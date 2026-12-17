"use client";

import { useSyncExternalStore } from "react";

import { getSessionUser, subscribeSessionUser, type SessionUser } from "@/lib/session-user";

/** React view of the signed-in user (kept apart so server code can import session-user). */
export function useSessionUser(): SessionUser | null {
  return useSyncExternalStore(subscribeSessionUser, getSessionUser, () => null);
}
