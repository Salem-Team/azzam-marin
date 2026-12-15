"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { ErrorScreen } from "@/components/brand/error-screen";
import { getLocalDbStorage, installLocalDbStorage } from "@/lib/local-db-storage";
import { setSessionUser, type SessionUser } from "@/lib/session-user";
import { rebaseBootWorkspace } from "@/lib/storage-workspace";

type GateState = "loading" | "ready" | "failed";

/**
 * On-premise mode (CR-LOCAL-DB-01): load the SQLite data before any store
 * hydrates. Never falls back to localStorage — that would split the data.
 */
export function LocalDbGate({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  // The sign-in page renders before any session exists and loads no ERP data.
  const onLoginPage = usePathname() === "/login";
  const [state, setState] = useState<GateState>(() =>
    !enabled || getLocalDbStorage() ? "ready" : "loading",
  );

  useEffect(() => {
    if (state !== "loading" || onLoginPage) return;
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops every in-memory store of the old session
          window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
          throw new Error("signed-out");
        }
        if (!res.ok) throw new Error(`me ${res.status}`);
        setSessionUser(((await res.json()) as { user: SessionUser }).user);
        return fetch("/api/kv", { cache: "no-store" });
      })
      .then((res) => {
        if (!res.ok) throw new Error(`kv ${res.status}`);
        return res.json() as Promise<Record<string, string>>;
      })
      .then((snapshot) => {
        if (cancelled) return;
        if (!getLocalDbStorage()) {
          installLocalDbStorage(snapshot);
          rebaseBootWorkspace();
        }
        setState("ready");
      })
      .catch((error: unknown) => {
        if (!cancelled && (error as Error)?.message !== "signed-out") setState("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [state, onLoginPage]);

  if (state === "ready" || onLoginPage) return <>{children}</>;
  if (state === "failed") {
    return <ErrorScreen kind="fault" standalone onReload={() => setState("loading")} />;
  }
  return null;
}
