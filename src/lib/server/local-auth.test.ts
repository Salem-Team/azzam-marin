import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { applyOps } from "@/lib/server/local-db";
import * as auth from "@/lib/server/local-auth";
import * as session from "@/lib/server/local-session";

const dir = mkdtempSync(path.join(tmpdir(), "azzam-auth-"));
process.env.AZZAM_DB_PATH = path.join(dir, "azzam.db");
process.env.AZZAM_LOCAL_DB = "1";

const users = [
  { id: "u-admin", nameEn: "Admin", nameAr: "مدير", role: "admin", status: "active" },
  { id: "u-sales", nameEn: "Sales", nameAr: "مبيعات", role: "sales", status: "active" },
  { id: "u-off", nameEn: "Off", nameAr: "موقوف", role: "admin", status: "disabled" },
];
applyOps([{ k: "azzam-marine:settings:users:v1", v: JSON.stringify({ version: 1, records: users }) }]);

test("only active users can sign in", () => {
  assert.deepEqual(auth.listLoginUsers().map((u) => u.id), ["u-admin", "u-sales"]);
});

test("first run: only an administrator, and the password becomes theirs", async () => {
  assert.equal(auth.isFirstRunSetup(), true);
  assert.deepEqual(await auth.signIn("u-sales", "secret1"), { ok: false, error: "setup-admin-only" });
  assert.deepEqual(await auth.signIn("u-admin", "123"), { ok: false, error: "weak-password" });
  assert.equal((await auth.signIn("u-admin", "secret1")).ok, true);
  assert.equal(auth.isFirstRunSetup(), false);
  assert.deepEqual(await auth.signIn("u-admin", "other1"), { ok: false, error: "wrong-password" });
  assert.deepEqual(await auth.signIn("u-sales", "secret1"), { ok: false, error: "no-password" });
  assert.deepEqual(await auth.signIn("u-off", "secret1"), { ok: false, error: "unknown-user" });
});

test("admin sets any password; others only their own with the current one", async () => {
  assert.deepEqual(await auth.setUserPassword({ actorId: "u-admin", userId: "u-sales", password: "sales11" }), { ok: true });
  assert.equal((await auth.signIn("u-sales", "sales11")).ok, true);
  assert.deepEqual(await auth.setUserPassword({ actorId: "u-sales", userId: "u-admin", password: "hacked1" }), { ok: false, error: "forbidden" });
  assert.deepEqual(await auth.setUserPassword({ actorId: "u-sales", userId: "u-sales", password: "new1234", currentPassword: "bad" }), { ok: false, error: "wrong-password" });
  assert.deepEqual(await auth.setUserPassword({ actorId: "u-sales", userId: "u-sales", password: "new1234", currentPassword: "sales11" }), { ok: true });
  assert.equal((await auth.signIn("u-sales", "new1234")).ok, true);
});

test("session token: valid, forged, expired", () => {
  const now = Date.now();
  const token = session.createSessionToken("u-admin", now);
  assert.equal(session.readSessionToken(token, now + 1000), "u-admin");
  assert.equal(session.readSessionToken(token, now + session.SESSION_TTL_MS + 1), null);
  const [, exp, sig] = token.split(".");
  const forged = `${Buffer.from("u-off").toString("base64url")}.${exp}.${sig}`;
  assert.equal(session.readSessionToken(forged, now), null);
  assert.equal(session.readSessionToken("garbage", now), null);
  assert.equal(session.readSessionToken(undefined, now), null);
});
