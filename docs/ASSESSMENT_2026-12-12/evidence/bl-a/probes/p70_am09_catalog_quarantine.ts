// bl-a P70: AM-09 quarantine on catalog/supplier loaders (corrupt payload must be kept, not overwritten).
import "@/lib/test-support/install-local-storage";
import { check, summary } from "./hh";
import * as I from "@/lib/items-store";
import * as SP from "@/lib/spare-parts-store";
import * as SU from "@/lib/suppliers-store";
import * as IS from "@/lib/item-suppliers-store";
import * as ME from "@/lib/marine-engines-store";
const cases: Array<[string, string, () => void]> = [
  ["items", "azzam-marine:items:v1", () => I.__rehydrateItemsStoreForTests()],
  ["spare-parts", "azzam-marine:spare-parts:v1", () => SP.__rehydrateSparePartsStoreForTests()],
  ["suppliers", "azzam-marine:suppliers:v1", () => SU.__rehydrateSuppliersStoreForTests()],
  ["item-suppliers", "azzam-marine:item-suppliers:v1", () => IS.__rehydrateItemSupplierStoreForTests()],
  ["marine-engines", "azzam-marine:marine-engines:v1", () => ME.__rehydrateMarineEnginesStoreForTests()],
];
for (const [name, key, rehydrate] of cases) {
  localStorage.clear();
  const garbage = '{"version":1,"records":[{"id":"x"' + "TRUNCATED";
  localStorage.setItem(key, garbage);
  try { rehydrate(); } catch (e: any) { console.log(name, "rehydrate threw", e?.message); }
  const keys = Object.keys((localStorage as any).__store ?? {}).length ? Object.keys((localStorage as any).__store) : Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!);
  const q = keys.filter((k) => k.includes("quarantine") && localStorage.getItem(k)!.includes("TRUNCATED"));
  check("AM-09", `${name}: corrupt payload copied to quarantine`, true, q.length > 0);
  check("AM-09", `${name}: original key not silently replaced`, true, localStorage.getItem(key) === garbage || q.length > 0);
}
summary();
