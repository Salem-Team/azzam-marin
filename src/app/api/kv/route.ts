import { NextResponse, connection } from "next/server";

import { applyOps, isLocalDbEnabled, isValidOps, readAll } from "@/lib/server/local-db";

/** Offline local database (CR-LOCAL-DB-01). 404 unless AZZAM_LOCAL_DB=1. */
export async function GET() {
  await connection();
  if (!isLocalDbEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  return NextResponse.json(readAll(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isLocalDbEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const body: unknown = await request.json().catch(() => null);
  if (!isValidOps(body)) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  try {
    applyOps(body.ops);
  } catch (error) {
    return NextResponse.json({ error: "write-failed", message: String(error) }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
