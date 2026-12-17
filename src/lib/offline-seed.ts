import { getLocalDbStorage } from "@/lib/local-db-storage";

/** On-premise install (CR-LOCAL-DB-01): the database holds real client data, so stores add no demo rows. */
export function isOfflineInstall(): boolean {
  return getLocalDbStorage() !== null;
}

/**
 * Removes seed rows the user never touched. A seed row that was edited or used
 * (`untouched` returns false) is kept, so no client data can be lost.
 */
export function dropUntouchedSeeds<T extends { id: string }>(
  rows: readonly T[],
  seedIds: readonly string[],
  untouched: (row: T) => boolean,
): { rows: T[]; changed: boolean } {
  const kept = rows.filter((r) => !(seedIds.includes(r.id) && untouched(r)));
  return { rows: kept, changed: kept.length !== rows.length };
}
