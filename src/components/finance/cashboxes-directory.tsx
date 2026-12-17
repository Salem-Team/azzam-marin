"use client";

import { TreasuryAccountsWorkspace } from "@/components/finance/treasury-accounts-workspace";

/** Cashboxes (Annex 01 §10.1) — dashboard-style list with statements per box. */
export function CashboxesDirectory() {
  return <TreasuryAccountsWorkspace kind="cashbox" />;
}
