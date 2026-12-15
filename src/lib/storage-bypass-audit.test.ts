import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

/**
 * Codex P1 (PR #1) regression guard: business data must go through the
 * workspace accessor (`getBrowserLocalStorage()` / `getWorkspaceStorage()`),
 * never raw localStorage, or the demo workspace can read and overwrite real
 * records.
 *
 * Allowed raw access — reviewed, not business records:
 * - storage-workspace.ts: the accessor itself (raw handle + demo view).
 * - preferences.ts: global UI preferences, shared by both workspaces by design.
 * - local-db-storage.ts: one-time copy of raw keys (prefixes kept) into an empty on-premise DB.
 */
const RAW_ALLOWED = new Set([
  "src/lib/storage-workspace.ts",
  "src/lib/preferences.ts",
  "src/lib/local-db-storage.ts",
]);

const RAW_PATTERNS = [
  /globalThis\.localStorage/,
  /globalThis as \{ localStorage/,
  /window\.localStorage/,
  /(?<![\w.])localStorage\.(getItem|setItem|removeItem|clear|key)\(/,
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "test-support") walk(p, out);
    } else if (/\.tsx?$/.test(name) && !/\.test\.ts$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

const root = process.cwd();
const files = walk(join(root, "src")).map((f) => ({
  path: relative(root, f),
  // Drop comment-only lines so doc text mentioning localStorage does not count.
  code: readFileSync(f, "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n"),
}));

describe("storage bypass audit", () => {
  it("no module outside the allow-list touches raw localStorage", () => {
    const offenders = files
      .filter((f) => !RAW_ALLOWED.has(f.path))
      .filter((f) => RAW_PATTERNS.some((re) => re.test(f.code)))
      .map((f) => f.path);
    assert.deepEqual(offenders, []);
  });

  it("the two modules named in the review use the workspace accessor", () => {
    for (const path of [
      "src/lib/spare-parts/spare-part-persist.ts",
      "src/lib/item-suppliers/item-supplier-persist.ts",
    ]) {
      const f = files.find((x) => x.path === path)!;
      assert.match(f.code, /getBrowserLocalStorage\(\)/, path);
    }
  });

  it("every IndexedDB database is opened through workspaceDbName()", () => {
    const opens = files.flatMap((f) =>
      [...f.code.matchAll(/indexedDB\.open\(([^,]+),/g)].map((m) => ({ path: f.path, arg: m[1]!.trim() })),
    );
    assert.ok(opens.length >= 3);
    for (const o of opens) assert.match(o.arg, /^workspaceDbName\(/, `${o.path}: ${o.arg}`);
  });
});
