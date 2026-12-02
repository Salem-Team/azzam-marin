import { NextResponse } from "next/server";

/** Frontend-only build — no database health check. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    mode: "frontend-only",
    persistence: "browser-localStorage",
  });
}
