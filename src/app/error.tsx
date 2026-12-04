"use client";

import { useEffect, useRef } from "react";

import { ErrorScreen } from "@/components/brand/error-screen";

const CHUNK_RELOAD_KEY = "azzam-chunk-reload-once";

function isChunkLoadError(error: Error): boolean {
  return (
    error.name === "ChunkLoadError" ||
    /Loading chunk|ChunkLoadError|Failed to load chunk/i.test(error.message)
  );
}

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tried = useRef(false);

  useEffect(() => {
    console.error(error);
    if (tried.current) return;
    if (!isChunkLoadError(error) || typeof window === "undefined") return;

    tried.current = true;
    try {
      if (sessionStorage.getItem(CHUNK_RELOAD_KEY) === "1") return;
      sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
    } catch {
      return;
    }
    window.location.reload();
  }, [error]);

  return (
    <ErrorScreen
      kind="fault"
      standalone
      onReload={() => {
        try {
          sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        } catch {
          /* ignore */
        }
        if (isChunkLoadError(error)) {
          window.location.reload();
          return;
        }
        reset();
      }}
    />
  );
}
