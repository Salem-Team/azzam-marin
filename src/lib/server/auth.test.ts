import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  capabilitiesForRole,
  roleHasCapability,
} from "@/lib/server/capabilities";
import { hashPassword, verifyPassword } from "@/lib/server/password";

describe("auth password hash", () => {
  it("hashes and verifies password with scrypt", async () => {
    const stored = await hashPassword("ChangeMe!Admin");
    assert.match(stored, /^scrypt:/);
    assert.equal(await verifyPassword("ChangeMe!Admin", stored), true);
    assert.equal(await verifyPassword("wrong", stored), false);
  });
});

describe("requirePermission capability deny", () => {
  it("denies readonly role from warehouses.write", () => {
    assert.equal(roleHasCapability("readonly", "warehouses.write"), false);
    assert.ok(capabilitiesForRole("readonly").includes("warehouses.read"));
  });

  it("allows admin role for warehouses.write", () => {
    assert.equal(roleHasCapability("admin", "warehouses.write"), true);
  });
});
