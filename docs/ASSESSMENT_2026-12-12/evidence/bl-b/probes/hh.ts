// bl-b assessment probe helpers (2026-12-12). Expected values are hand-computed in each probe before running.
export const results: Array<{ id: string; check: string; expected: unknown; actual: unknown; pass: boolean }> = [];
export function check(id: string, what: string, expected: unknown, actual: unknown, tol = 0.011) {
  let pass: boolean;
  if (typeof expected === "number" && typeof actual === "number") pass = Math.abs(expected - actual) <= tol;
  else if (typeof expected === "string" && expected.endsWith("*") && typeof actual === "string") pass = actual.startsWith(expected.slice(0, -1));
  else pass = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({ id, check: what, expected, actual, pass });
  console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${what} :: expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`);
  return pass;
}
export function info(id: string, what: string, v: unknown) { console.log(`INFO [${id}] ${what} :: ${JSON.stringify(v)}`); }
export function tryCode(fn: () => unknown): string {
  try { const r = fn(); return "ok"; } catch (e) { const err = e as { code?: string; message?: string }; return `throw:${err?.code ?? err?.message}`; }
}
export function summary() {
  const f = results.filter((r) => !r.pass).length;
  console.log(`\nSUMMARY: ${results.length - f}/${results.length} pass, ${f} fail`);
}
