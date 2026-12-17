import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Sign-in sessions for the offline install (CR-LOCAL-DB-01, TA-SEC-01).
 * A session is `<userId>.<expiresMs>.<hmac>` in an HttpOnly cookie; the HMAC
 * key is a random secret kept next to the database, so it never leaves the PC.
 * No sqlite import here: the proxy uses this module on every request.
 */

export const SESSION_COOKIE = "azzam_session";
/**
 * Each request renews the session, so the PC stays signed in (client asked, 2026-12-17)
 * and only signs out after 30 days unused or on Sign out.
 */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function isSignInRequired(): boolean {
  return process.env.AZZAM_LOCAL_DB === "1";
}

let secret: Buffer | null = null;

function secretFile(): string {
  const db = process.env.AZZAM_DB_PATH || path.join(process.cwd(), "data", "azzam.db");
  return path.join(path.dirname(db), "auth-secret");
}

function getSecret(): Buffer {
  if (secret) return secret;
  const file = secretFile();
  if (existsSync(file)) {
    secret = Buffer.from(readFileSync(file, "utf8").trim(), "base64");
  }
  if (!secret || secret.length < 32) {
    secret = randomBytes(32);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, secret.toString("base64"), { mode: 0o600 });
  }
  return secret;
}

function mac(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload = `${Buffer.from(userId).toString("base64url")}.${now + SESSION_TTL_MS}`;
  return `${payload}.${mac(payload)}`;
}

/** The signed-in user id, or null when the token is missing, forged or expired. */
export function readSessionToken(token: string | undefined | null, now = Date.now()): string | null {
  return readSession(token, now)?.userId ?? null;
}

export function readSession(
  token: string | undefined | null,
  now = Date.now(),
): { userId: string; expiresAt: number } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [idPart, expPart, sig] = parts as [string, string, string];
  const expected = Buffer.from(mac(`${idPart}.${expPart}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const exp = Number(expPart);
  if (!Number.isFinite(exp) || exp <= now) return null;
  const userId = Buffer.from(idPart, "base64url").toString();
  return userId ? { userId, expiresAt: exp } : null;
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "strict" as const,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}
