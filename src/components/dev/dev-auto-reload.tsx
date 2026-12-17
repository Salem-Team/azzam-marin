"use client";

import { useEffect, useRef } from "react";

const STAMP_KEY = "azzam-live-stamp";
const LAST_RELOAD_KEY = "azzam-live-reload-at";
const MIN_RELOAD_GAP_MS = 10_000;

/**
 * Local-only: polls /dev-build.json and reloads once when the live server
 * finishes a *new* rebuild. Production builds omit public/dev-build.json.
 *
 * Hardened against reload loops:
 * - remembers the last applied stamp in sessionStorage
 * - enforces a minimum gap between reloads
 * - never mutates the URL with `_live` query spam
 */
export function DevAutoReload() {
  const armed = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = window.location.hostname;
    if (host !== "127.0.0.1" && host !== "localhost") return;

    let cancelled = false;

    const readApplied = () => {
      try {
        return sessionStorage.getItem(STAMP_KEY);
      } catch {
        return null;
      }
    };

    const writeApplied = (stamp: string) => {
      try {
        sessionStorage.setItem(STAMP_KEY, stamp);
        sessionStorage.setItem(LAST_RELOAD_KEY, String(Date.now()));
      } catch {
        /* private mode */
      }
    };

    const canReload = () => {
      try {
        const last = Number(sessionStorage.getItem(LAST_RELOAD_KEY) || "0");
        return Date.now() - last >= MIN_RELOAD_GAP_MS;
      } catch {
        return true;
      }
    };

    const tick = async () => {
      try {
        const res = await fetch(`/dev-build.json?_=${Date.now()}`, {
          cache: "no-store",
        });
        // No file on the first poll: no live server here (e.g. the offline install), so stop.
        if (res.status === 404 && !armed.current) {
          window.clearInterval(id);
          return;
        }
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { t?: string | number };
        const stamp = String(data.t ?? "");
        if (!stamp) return;

        const applied = readApplied();

        // First observation this tab: adopt stamp, never reload.
        if (!armed.current) {
          armed.current = true;
          if (!applied) writeApplied(stamp);
          return;
        }

        if (applied === stamp) return;
        if (!canReload()) return;

        writeApplied(stamp);
        // Full reload without polluting the URL.
        window.location.reload();
      } catch {
        /* server rebuilding / offline */
      }
    };

    const id = window.setInterval(() => void tick(), 2000);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return null;
}
