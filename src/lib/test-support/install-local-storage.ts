/**
 * Test-only: import FIRST so stores hydrate from an empty in-memory
 * localStorage (node:test runs each file in its own process).
 */
const map = new Map<string, string>();
globalThis.localStorage = {
  get length() {
    return map.size;
  },
  clear() {
    map.clear();
  },
  getItem(key: string) {
    return map.has(key) ? map.get(key)! : null;
  },
  key(index: number) {
    return [...map.keys()][index] ?? null;
  },
  removeItem(key: string) {
    map.delete(key);
  },
  setItem(key: string, value: string) {
    map.set(key, String(value));
  },
};
