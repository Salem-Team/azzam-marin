import { cookies } from "next/headers";
import { NextResponse, connection } from "next/server";

import { findLoginUser } from "@/lib/server/local-auth";
import { SESSION_COOKIE, isSignInRequired, readSessionToken } from "@/lib/server/local-session";

export async function GET() {
  await connection();
  if (!isSignInRequired()) {
    return NextResponse.json({ error: "frontend-only" }, { status: 501 });
  }
  const userId = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  const user = userId ? findLoginUser(userId) : null;
  if (!user) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
}
