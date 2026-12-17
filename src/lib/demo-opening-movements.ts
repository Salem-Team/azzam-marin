import type { CashMovement } from "@/types/finance";

/**
 * Demo-mode opening balances for the canonical cashboxes / bank accounts.
 * Builds ≤ 0.7.32 seeded these into every browser automatically; they are
 * now installed only by "Load demo data" and removed by its purge.
 */
/** Movement ids of the demo opening balances (cashboxes + bank accounts). */
export const DEMO_OPENING_MOVEMENT_IDS: ReadonlySet<string> = new Set([
  "cbm-main-open",
  "cbm-egp-open",
  "bam-usd-open",
  "bam-egp-open",
]);

export const DEMO_OPENING_AT = "2026-01-01T00:00:00.000Z";

type Account = { balance: number; movements: CashMovement[]; updatedAt: string };

/** Adds the opening movement as the oldest entry; null when already present. */
export function withDemoOpening<T extends Account>(
  account: T,
  movementId: string,
  accountId: string,
  amount: number,
  stamp: string,
): T | null {
  if (account.movements.some((m) => m.id === movementId)) return null;
  const opening: CashMovement = {
    id: movementId,
    at: DEMO_OPENING_AT,
    amount,
    balanceAfter: amount,
    referenceType: "adjustment",
    referenceId: accountId,
    noteEn: "Opening balance (demo)",
    noteAr: "رصيد افتتاحي (عرض)",
  };
  return {
    ...account,
    balance: account.balance + amount,
    movements: [
      ...account.movements.map((m) => ({
        ...m,
        balanceAfter: m.balanceAfter + amount,
      })),
      opening,
    ],
    updatedAt: stamp,
  };
}

/** Removes the opening movement and shifts later running balances; null when absent. */
export function withoutDemoOpening<T extends Account>(
  account: T,
  movementId: string,
  stamp: string,
): T | null {
  const opening = account.movements.find((m) => m.id === movementId);
  if (!opening) return null;
  return {
    ...account,
    balance: account.balance - opening.amount,
    movements: account.movements
      .filter((m) => m.id !== movementId)
      .map((m) => ({ ...m, balanceAfter: m.balanceAfter - opening.amount })),
    updatedAt: stamp,
  };
}
