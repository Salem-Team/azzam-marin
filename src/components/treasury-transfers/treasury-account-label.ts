"use client";

import { getBankAccountById } from "@/lib/bank-accounts-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { bankAccountDetailsHref, cashboxDetailsHref } from "@/lib/record-routes";
import type { Locale } from "@/types/i18n";
import type { TreasuryAccountKind } from "@/types/treasury-transfer";

export function treasuryAccountLabel(kind: TreasuryAccountKind, id: string, locale: Locale): string {
  const a = kind === "cashbox" ? getCashboxById(id) : getBankAccountById(id);
  if (!a) return id;
  return `${a.code} · ${locale === "ar" ? a.nameAr || a.nameEn : a.nameEn || a.nameAr}`;
}

export function treasuryAccountHref(kind: TreasuryAccountKind, id: string): string {
  return kind === "cashbox" ? cashboxDetailsHref(id) : bankAccountDetailsHref(id);
}
