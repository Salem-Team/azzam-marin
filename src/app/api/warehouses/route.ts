import { NextResponse } from "next/server";

/**
 * Warehouses are managed via `src/lib/warehouses-store.ts` (browser-local).
 * This route exists only so accidental API calls get an honest response.
 */
export async function GET() {
  return NextResponse.json(
    {
      error: "frontend-only",
      message:
        "Use the Warehouses UI and warehouses-store — no server warehouse API.",
    },
    { status: 501 },
  );
}

export async function POST() {
  return GET();
}
