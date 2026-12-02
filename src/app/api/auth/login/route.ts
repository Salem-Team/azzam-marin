import { NextResponse } from "next/server";

/**
 * Intentionally unavailable. AZZAM MARINE ERP is frontend-only:
 * session/preferences use browser stores — not server auth.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: "frontend-only",
      message:
        "Server authentication is out of scope. Use the browser session / settings UI.",
    },
    { status: 501 },
  );
}
