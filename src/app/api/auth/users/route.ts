import { NextResponse, connection } from "next/server";

import { hasPassword, isFirstRunSetup, listLoginUsers } from "@/lib/server/local-auth";
import { isSignInRequired } from "@/lib/server/local-session";

/** Sign-in screen data: active users (names and roles only) and whether first-run setup applies. */
export async function GET() {
  await connection();
  if (!isSignInRequired()) {
    return NextResponse.json({ error: "frontend-only" }, { status: 501 });
  }
  const users = listLoginUsers().map((u) => ({ ...u, hasPassword: hasPassword(u.id) }));
  return NextResponse.json(
    { setup: isFirstRunSetup(), users },
    { headers: { "Cache-Control": "no-store" } },
  );
}
