import { NextResponse } from "next/server";

/** Frontend-only — no server session to destroy. */
export async function POST() {
  return NextResponse.json(
    {
      error: "frontend-only",
      message: "No server session. Clear browser preferences locally if needed.",
    },
    { status: 501 },
  );
}
