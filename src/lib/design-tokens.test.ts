import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/**
 * PH0-14: every `var(--am-*)` used in the app must be defined in a stylesheet.
 * An undefined token resolves to nothing (e.g. white text on a transparent
 * button), which is how the Save buttons became invisible.
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

describe("design tokens", () => {
  it("PH0-14: no undefined --am-* token is referenced", () => {
    const files = walk(join(process.cwd(), "src"));
    const defined = new Set<string>();
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      // Stylesheet declarations (`--am-x: …`).
      if (f.endsWith(".css")) {
        for (const m of text.matchAll(/(--am-[a-z0-9-]+)\s*:/g)) defined.add(m[1]!);
      }
      // Inline style properties set at runtime (`"--am-x": …`).
      for (const m of text.matchAll(/["'](--am-[a-z0-9-]+)["'](?:\s+as\s+string)?\]?\s*:/g)) {
        defined.add(m[1]!);
      }
    }
    const missing = new Map<string, string>();
    for (const f of files) {
      for (const m of readFileSync(f, "utf8").matchAll(/var\((--am-[a-z0-9-]+)/g)) {
        if (!defined.has(m[1]!)) missing.set(m[1]!, f);
      }
    }
    assert.deepEqual([...missing.entries()], []);
  });

  it("PH0-14: the removed --am-interaction token is not used anywhere", () => {
    const files = walk(join(process.cwd(), "src"));
    const hits = files.filter((f) => readFileSync(f, "utf8").includes("--am-interaction"));
    assert.deepEqual(hits, []);
  });
});
