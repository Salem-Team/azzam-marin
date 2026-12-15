import { NextResponse, type NextRequest } from "next/server";

import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  createSessionToken,
  isSignInRequired,
  readSession,
  sessionCookie,
} from "@/lib/server/local-session";

/** Paths reachable before sign-in on the offline install. */
const PUBLIC = ["/login", "/api/auth/login", "/api/auth/users", "/api/health"];

/** Offline install (TA-SEC-01): every page and API needs a signed-in session. */
export function proxy(request: NextRequest) {
  if (!isSignInRequired()) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  if (PUBLIC.includes(pathname)) return NextResponse.next();
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) {
    const res = NextResponse.next();
    // Renew at most every few minutes so a user at work is never signed out mid-task.
    if (session.expiresAt - Date.now() < SESSION_TTL_MS - 5 * 60 * 1000) {
      res.cookies.set(sessionCookie(createSessionToken(session.userId)));
    }
    return res;
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "signed-out" }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Static assets and the brand files load without a session (the sign-in page needs them).
  matcher: ["/((?!_next/static|_next/image|brand/|favicon.ico|icon.png|apple-icon.png|.*\\.(?:png|jpg|svg|ico|webp|woff2?|json)$).*)"],
};
