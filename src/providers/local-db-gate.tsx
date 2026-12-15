"use client";

import { useEffect, useState, type ReactNode } from "react";

import { ErrorScreen } from "@/components/brand/error-screen";
import { getLocalDbStorage, installLocalDbStorage } from "@/lib/local-db-storage";
import { rebaseBootWorkspace } from "@/lib/storage-workspace";

type GateState = "loading" | "ready" | "failed";

/**
 * On-premise mode (CR-LOCAL-DB-01): load the SQLite data before any store
 * hydrates. Never falls back to localStorage — that would split the data.
 */
export function LocalDbGate({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [state, setState] = useState<GateState>(() =>
    !enabled || getLocalDbStorage() ? "ready" : "loading",
  );

  useEffect(() => {
    if (state !== "loading") return;
    let cancelled = false;
    fetch("/api/kv", { cache: "no-store" })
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
      .catch(() => {
        if (!cancelled) setState("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [state]);

  if (state === "ready") return <>{children}</>;
  if (state === "failed") {
    return <ErrorScreen kind="fault" standalone onReload={() => setState("loading")} />;
  }
  return null;
}
