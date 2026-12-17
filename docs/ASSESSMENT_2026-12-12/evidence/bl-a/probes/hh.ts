// Minimal check harness for bl-a assessment probes.
export const results: Array<{ id: string; check: string; expected: unknown; actual: unknown; pass: boolean }> = [];
export function check(id: string, what: string, expected: unknown, actual: unknown, tol = 0.005) {
  let pass: boolean;
  if (typeof expected === "number" && typeof actual === "number") pass = Math.abs(expected - actual) <= tol;
  else if (expected === "throw:*") pass = typeof actual === "string" && actual.startsWith("throw");
  else pass = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({ id, check: what, expected, actual, pass });
  console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${what} :: expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`);
}
export function info(id: string, msg: string, v?: unknown) { console.log(`INFO [${id}] ${msg}${v === undefined ? "" : " :: " + JSON.stringify(v)}`); }
export function tryCode(fn: () => unknown): string {
  try { fn(); return "ok"; } catch (e: any) { return `throw:${e?.code ?? e?.message}`; }
}
export function summary() {
  const f = results.filter((r) => !r.pass).length;
  console.log(`\nSUMMARY: ${results.length - f}/${results.length} pass, ${f} fail`);
}
