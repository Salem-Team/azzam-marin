// AM-01 residual probe: real workspace; MODE=fresh (no key) | empty (user deleted every record: {"version":1,"records":[]})
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const MOD = process.env.MOD!, FN = process.env.FN!, KEY = process.env.KEY!, MODE = process.env.MODE!;
if (MODE === "empty") raw.setItem(KEY, JSON.stringify({ version: 1, records: [] }));
(async () => {
  const m = await import(MOD);
  const r = m[FN]();
  await new Promise((res) => setTimeout(res, 20));
  const v = raw.getItem(KEY);
  let stored = -1; try { stored = JSON.parse(v!).records.length; } catch {}
  console.log(JSON.stringify({ MOD, MODE, workspace: "real", inMemory: Array.isArray(r) ? r.length : -1, storedRecordsInRealKey: stored, sampleIds: Array.isArray(r) ? r.slice(0, 3).map((x: { id: string }) => x.id) : [] }));
})();
