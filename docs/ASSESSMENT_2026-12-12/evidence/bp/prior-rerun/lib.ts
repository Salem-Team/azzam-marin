export type Res = { id: string; step: string; expected: unknown; actual: unknown; pass: boolean; note?: string };
export const results: Res[] = [];
let n = 0;
function eq(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 0.011;
  return JSON.stringify(a) === JSON.stringify(b);
}
export function check(step: string, expected: unknown, actual: unknown, note?: string) {
  const pass = eq(expected, actual);
  results.push({ id: `S${++n}`, step, expected, actual, pass, note });
  return pass;
}
export function expectThrow(step: string, fn: () => unknown, code?: string, note?: string) {
  try {
    const r = fn();
    results.push({ id: `S${++n}`, step, expected: `throw ${code ?? "any"}`, actual: `no throw (${summ(r)})`, pass: false, note });
    return r;
  } catch (e: any) {
    const c = e?.code ?? e?.message;
    const pass = !code || c === code;
    results.push({ id: `S${++n}`, step, expected: `throw ${code ?? "any"}`, actual: `throw ${c}`, pass, note });
  }
}
export function tryRun<T>(step: string, fn: () => T): T | undefined {
  try { return fn(); } catch (e: any) {
    results.push({ id: `S${++n}`, step, expected: "no throw", actual: `throw ${e?.code ?? e?.message}`, pass: false });
    return undefined;
  }
}
export function info(step: string, actual: unknown) {
  results.push({ id: `S${++n}`, step, expected: "(info)", actual, pass: true, note: "info" });
}
function summ(r: any) { try { return JSON.stringify(r)?.slice(0, 120); } catch { return String(r); } }
export function report(name: string) {
  if (process.env.COMBINED && name !== "B6") return;
  const fs = require("node:fs");
  const total = results.filter((r) => r.note !== "info").length;
  const passed = results.filter((r) => r.pass && r.note !== "info").length;
  for (const r of results) {
    console.log(`${r.pass ? "PASS" : "FAIL"} ${r.id} ${r.step} | exp=${JSON.stringify(r.expected)} act=${JSON.stringify(r.actual)}${r.note && r.note !== "info" ? " | " + r.note : ""}`);
  }
  console.log(`== ${name}: ${passed}/${total} passed`);
  fs.writeFileSync(`${__dirname}/out-${name}.json`, JSON.stringify({ name, passed, total, results }, null, 2));
}
