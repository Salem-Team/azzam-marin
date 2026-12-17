import { NextResponse, connection } from "next/server";

import { isLocalDbEnabled, localDbPath } from "@/lib/server/local-db";

export async function GET() {
  await connection();
  return NextResponse.json(
    isLocalDbEnabled()
      ? { ok: true, mode: "on-premise", persistence: "sqlite", db: localDbPath() }
      : { ok: true, mode: "frontend-only", persistence: "browser-localStorage" },
  );
}
