import { NextResponse } from "next/server";

/** Frontend-only — no server identity. */
export async function GET() {
  return NextResponse.json(
    {
      error: "frontend-only",
      message: "Server identity is out of scope for this build.",
    },
    { status: 501 },
  );
}
