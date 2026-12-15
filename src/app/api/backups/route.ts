import { NextResponse, connection } from "next/server";

import { backupStatus, isLocalDbEnabled } from "@/lib/server/local-db";

/** Offline install: daily database backups and their second copy (TA-BK-01/02). */
export async function GET() {
  await connection();
  if (!isLocalDbEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  return NextResponse.json(backupStatus(), { headers: { "Cache-Control": "no-store" } });
}
