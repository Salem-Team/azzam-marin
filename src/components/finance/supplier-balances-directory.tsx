"use client";

import { PartyAccountsWorkspace } from "@/components/finance/party-accounts-workspace";

/** Supplier accounts (Annex 01 §10.4) — balances, dues, aging, statements. */
export function SupplierBalancesDirectory() {
  return <PartyAccountsWorkspace kind="suppliers" />;
}
