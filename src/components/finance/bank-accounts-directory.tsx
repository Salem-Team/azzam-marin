"use client";

import { TreasuryAccountsWorkspace } from "@/components/finance/treasury-accounts-workspace";

/** Bank accounts (Annex 01 §10.2) — balances, movements, transfers, statements. */
export function BankAccountsDirectory() {
  return <TreasuryAccountsWorkspace kind="bank" />;
}
