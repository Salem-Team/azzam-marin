import { NextResponse } from "next/server";

import { SESSION_COOKIE, isSignInRequired } from "@/lib/server/local-session";

export async function POST() {
  if (!isSignInRequired()) {
    return NextResponse.json({ error: "frontend-only" }, { status: 501 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: SESSION_COOKIE, value: "", path: "/", maxAge: 0 });
  return res;
}
