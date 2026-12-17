// File-backed localStorage so separate processes act as successive page loads.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const IN = process.env.STORE_IN, OUT = process.env.STORE_OUT;
const map = new Map<string, string>(IN && existsSync(IN) ? Object.entries(JSON.parse(readFileSync(IN, "utf8"))) : []);
globalThis.localStorage = {
  get length() { return map.size; }, clear() { map.clear(); },
  getItem(k: string) { return map.has(k) ? map.get(k)! : null; },
  key(i: number) { return [...map.keys()][i] ?? null; },
  removeItem(k: string) { map.delete(k); }, setItem(k: string, v: string) { map.set(k, String(v)); },
} as Storage;
export function flush() { if (OUT) writeFileSync(OUT, JSON.stringify(Object.fromEntries(map))); }
process.on("exit", flush);
