import { NextResponse } from "next/server";

import { signIn } from "@/lib/server/local-auth";
import { createSessionToken, isSignInRequired, sessionCookie } from "@/lib/server/local-session";

/** Offline install sign-in (TA-SEC-01). Elsewhere the build has no server identity. */
export async function POST(request: Request) {
  if (!isSignInRequired()) {
    return NextResponse.json({ error: "frontend-only" }, { status: 501 });
  }
  const body = (await request.json().catch(() => null)) as { userId?: unknown; password?: unknown } | null;
  if (typeof body?.userId !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const result = await signIn(body.userId, body.password);
  if (!result.ok) {
    // Slow down password guessing on the shop PC.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: result.error }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, user: result.user });
  res.cookies.set(sessionCookie(createSessionToken(result.user.id)));
  return res;
}
