// Must be imported FIRST: in-memory localStorage (empty REAL workspace) + controllable clock.
const map = new Map<string, string>();
(globalThis as any).localStorage = {
  get length() { return map.size; },
  clear() { map.clear(); },
  getItem(k: string) { return map.has(k) ? map.get(k)! : null; },
  key(i: number) { return [...map.keys()][i] ?? null; },
  removeItem(k: string) { map.delete(k); },
  setItem(k: string, v: string) { map.set(k, String(v)); },
};
const RealDate = Date;
let fakeNow = new RealDate("2026-11-01T10:00:00.000Z").getTime();
class FakeDate extends RealDate {
  constructor(...args: any[]) {
    if (args.length === 0) { fakeNow += 1; super(fakeNow); }
    else super(...(args as [any]));
  }
  static now() { fakeNow += 1; return fakeNow; }
}
(globalThis as any).Date = FakeDate;
/** Set wall clock to local noon-ish of an ISO date (Africa/Cairo = UTC+2). */
export function setDay(isoDate: string) {
  fakeNow = new RealDate(`${isoDate}T10:00:00.000Z`).getTime();
}
export const __realDate = RealDate;
export function setInstant(iso: string) { fakeNow = new RealDate(iso).getTime(); }
