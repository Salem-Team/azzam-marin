import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/** PH0-23: the CI workflow runs every gate and cannot pass on a failure. */
describe("CI workflow", () => {
  const yml = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");
  const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as {
    scripts: Record<string, string>;
  };

  it("runs on pushes to main and on pull requests", () => {
    assert.match(yml, /push:\s*\n\s*branches:\s*\[main\]/);
    assert.match(yml, /pull_request:/);
  });

  it("installs from the lockfile and runs test, typecheck, lint and build", () => {
    for (const step of ["npm ci", "npm test", "npm run typecheck", "npm run lint", "npm run build"]) {
      assert.ok(yml.includes(`run: ${step}`), `missing step: ${step}`);
    }
    for (const script of ["test", "typecheck", "lint", "build", "verify"]) {
      assert.ok(pkg.scripts[script], `missing npm script: ${script}`);
    }
  });

  it("has no step that can swallow a failure and uses no secrets", () => {
    assert.ok(!/continue-on-error:\s*true/.test(yml));
    assert.ok(!/\|\|\s*true/.test(yml));
    assert.ok(!/secrets\./.test(yml));
    assert.ok(!/\|\|\s*true/.test(pkg.scripts.verify!));
  });

  it("uses the Node major the project is developed on", () => {
    assert.match(yml, /node-version:\s*22/);
  });
});
