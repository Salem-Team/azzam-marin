import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { setUserPassword } from "@/lib/server/local-auth";
import { SESSION_COOKIE, isSignInRequired, readSessionToken } from "@/lib/server/local-session";

export async function POST(request: Request) {
  if (!isSignInRequired()) {
    return NextResponse.json({ error: "frontend-only" }, { status: 501 });
  }
  const actorId = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!actorId) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as
    | { userId?: unknown; password?: unknown; currentPassword?: unknown }
    | null;
  if (typeof body?.userId !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const result = await setUserPassword({
    actorId,
    userId: body.userId,
    password: body.password,
    currentPassword: typeof body.currentPassword === "string" ? body.currentPassword : undefined,
  });
  if (!result.ok) {
    const status = result.error === "forbidden" ? 403 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ ok: true });
}
