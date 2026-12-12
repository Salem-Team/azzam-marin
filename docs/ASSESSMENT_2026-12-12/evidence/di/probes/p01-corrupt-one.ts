// AM-09 probe: one store per process. env: MOD, FN, KEY, PAYLOAD(kind)
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const MOD = process.env.MOD!, FN = process.env.FN!, KEY = process.env.KEY!, KIND = process.env.KIND ?? "garbage";
const payloads: Record<string, string> = {
  garbage: '{"version":1,"records":[{"id":"REAL-1","truncated',
  v2: JSON.stringify({ version: 2, records: [{ id: "REAL-V2", note: "newer build" }] }),
};
const payload = payloads[KIND]!;
raw.setItem(KEY, payload);
(async () => {
  const m = await import(MOD);
  let n: unknown = "n/a";
  try { const r = m[FN](); n = Array.isArray(r) ? r.length : typeof r; } catch (e) { n = "throw:" + (e as Error).message; }
  await new Promise((r) => setTimeout(r, 20));
  const after = raw.getItem(KEY);
  const q: string[] = [];
  for (let i = 0; i < raw.length; i++) { const k = raw.key(i)!; if (k.startsWith("azzam-marine:quarantine:v1:")) { const v = JSON.parse(raw.getItem(k)!); if (v.key === KEY && v.raw === payload) q.push(k); } }
  const preserved = after === payload || q.length > 0;
  let afterSummary = after === payload ? "UNCHANGED" : after == null ? "REMOVED" : "OVERWRITTEN:" + (after.length > 120 ? after.slice(0, 120) + "…" : after);
  console.log(JSON.stringify({ MOD, KIND, KEY, listed: n, preserved, quarantined: q.length, after: afterSummary }));
})();
