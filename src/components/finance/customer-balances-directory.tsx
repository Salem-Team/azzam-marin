"use client";

import { PartyAccountsWorkspace } from "@/components/finance/party-accounts-workspace";

/** Customer accounts (Annex 01 §10.3) — balances, dues, aging, statements. */
export function CustomerBalancesDirectory() {
  return <PartyAccountsWorkspace kind="customers" />;
}
