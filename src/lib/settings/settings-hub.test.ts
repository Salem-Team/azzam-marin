import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { DEFAULT_COST_VISIBILITY_BY_ROLE } from "@/lib/cost-visibility";
import { rolePermissionKeys } from "@/lib/settings/demo-persona-store";
import {
  buildRoleAccess,
  buildUsersHub,
  companyCompleteness,
  costMatrixDiff,
  costMatrixSummary,
  formatSequenceNumber,
  resolveCostMatrix,
  sequenceHeadroom,
  sequenceLowered,
  translationCoverage,
  validateCompany,
  validateSequence,
  validateUserForm,
} from "@/lib/settings/settings-hub";
import type { DocumentSequenceConfig, SettingsUserRecord } from "@/types/settings";

function ensureLocalStorage() {
  const map = new Map<string, string>();
  (globalThis as { localStorage?: Storage }).localStorage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, v),
  } as Storage;
}

const user = (p: Partial<SettingsUserRecord>): SettingsUserRecord => ({
  id: "u1",
  email: "a@x.test",
  nameEn: "A",
  nameAr: "أ",
  role: "sales",
  status: "active",
  phone: "",
  serverUserId: null,
  pendingServerSync: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...p,
});

describe("users", () => {
  const users = [user({ id: "u1", email: "a@x.test" }), user({ id: "u2", email: "b@x.test", role: "admin" })];

  it("validates email, names, Arabic name, phone and duplicates", () => {
    const base = { email: "b@x.test", nameEn: "B", nameAr: "Bee", role: "sales" as const, status: "active" as const, phone: "12" };
    const e = validateUserForm(base, users, "u1");
    assert.equal(e.email, "duplicate");
    assert.equal(e.nameAr, "arabic");
    assert.equal(e.phone, "phone");
    assert.deepEqual(validateUserForm({ ...base, email: "b@x.test", nameAr: "بي", phone: "+20 100 111 2222" }, users, "u2"), {});
    assert.equal(validateUserForm({ ...base, email: "nope" }, users).email, "email");
    assert.equal(validateUserForm({ ...base, nameEn: " " }, users).nameEn, undefined);
    assert.equal(validateUserForm({ ...base, nameAr: " " }, users).nameAr, "required");
  });

  it("maps role access from the sidebar permission keys", () => {
    const admin = buildRoleAccess(rolePermissionKeys("admin"));
    assert.equal(admin.fullAccess, true);
    assert.equal(admin.allowed, admin.total);
    const ro = buildRoleAccess(rolePermissionKeys("readonly"));
    assert.ok(ro.allowed < ro.total);
    assert.ok(ro.groups.some((g) => g.items.some((i) => i.id === "dashboard" && i.allowed)));
    assert.ok(ro.groups.some((g) => g.items.some((i) => i.id === "users-permissions" && !i.allowed)));
  });

  it("summarises users and their activity", () => {
    const hub = buildUsersHub([...users, user({ id: "u3", email: "c@x.test", status: "disabled" })], [
      { actorUserId: "u1", createdAt: "2026-02-01T00:00:00.000Z", entityType: "item" } as never,
      { actorUserId: "u1", createdAt: "2026-03-01T00:00:00.000Z", entityType: "user" } as never,
    ]);
    assert.equal(hub.totals.users, 3);
    assert.equal(hub.totals.disabled, 1);
    assert.equal(hub.totals.admins, 1);
    assert.equal(hub.byRole.sales.total, 2);
    assert.equal(hub.activityByUser.get("u1")!.performed, 2);
    assert.equal(hub.activityByUser.get("u1")!.lastAt, "2026-03-01T00:00:00.000Z");
    assert.equal(hub.userEvents.length, 1);
  });
});

describe("users store guards", () => {
  beforeEach(async () => {
    ensureLocalStorage();
    const s = await import("@/lib/settings/users-settings-store");
    s.__resetUsersSettingsForTests();
  });

  it("keeps the session admin and the last active admin", async () => {
    const s = await import("@/lib/settings/users-settings-store");
    const me = s.listSettingsUsers().find((u) => u.role === "admin")!;
    assert.throws(() => s.updateSettingsUser(me.id, { ...me, role: "sales" }), /immutable-demo/);
    assert.throws(() => s.setSettingsUserStatus(me.id, "disabled"), /immutable-demo/);
    const other = s.createSettingsUser({ email: "z@x.test", nameEn: "Z", nameAr: "ز", role: "admin", status: "active", phone: "" });
    s.setSettingsUserStatus(other.id, "disabled");
    assert.equal(s.listSettingsUsers().find((u) => u.id === other.id)!.status, "disabled");
  });
});

describe("cost visibility matrix", () => {
  it("resolves overrides, summarises and diffs", () => {
    const before = resolveCostMatrix({ byRole: {} });
    assert.deepEqual(before.sales, DEFAULT_COST_VISIBILITY_BY_ROLE.sales);
    const after = resolveCostMatrix({ byRole: { sales: { item_cost: true } } });
    const sum = costMatrixSummary(after);
    assert.equal(sum.overrides, 1);
    assert.equal(sum.cells, 35);
    assert.deepEqual(costMatrixDiff(before, after), [{ role: "sales", costClass: "item_cost", from: false, to: true }]);
  });
});

describe("company", () => {
  it("measures completeness and validates", () => {
    const c = { nameEn: "AZ", nameAr: "عزام", addressEn: "", addressAr: "", phone: "+20 3 1234 5678", email: "bad", taxId: "" };
    const comp = companyCompleteness(c);
    assert.equal(comp.filled, 4);
    assert.deepEqual(comp.missing, ["addressEn", "addressAr", "taxId"]);
    assert.equal(validateCompany(c).email, "email");
    assert.equal(validateCompany({ ...c, nameAr: "Azzam" }).nameAr, "arabic");
  });
});

describe("document numbering", () => {
  const all: DocumentSequenceConfig[] = [
    { kind: "purchase_order", prefix: "PO", nextSequence: 40, padLength: 4 },
    { kind: "goods_receipt", prefix: "GR", nextSequence: 12, padLength: 4 },
  ];
  it("formats and validates sequences", () => {
    assert.equal(formatSequenceNumber(all[0]!, 2026), "PO-0040-2026");
    assert.deepEqual(validateSequence({ ...all[1]!, prefix: "po" }, all), ["prefixDuplicate"]);
    assert.deepEqual(validateSequence({ ...all[1]!, prefix: "1X" }, all), ["prefixFormat"]);
    assert.deepEqual(validateSequence({ ...all[1]!, nextSequence: 12345 }, all), ["overflow"]);
    assert.deepEqual(validateSequence({ ...all[1]!, padLength: 2 }, all), ["padInvalid"]);
    assert.equal(sequenceLowered(all[0], { ...all[0]!, nextSequence: 10 }), true);
    assert.equal(sequenceHeadroom(all[0]!), 9960);
  });
});

describe("languages", () => {
  it("counts translated keys", () => {
    const cov = translationCoverage({ a: "Hi", b: "Bye", c: "OK" }, { a: "أهلا", b: "Bye", c: "" });
    assert.deepEqual(cov, { keys: 3, translated: 1, missing: 1, pct: 33 });
  });
});
