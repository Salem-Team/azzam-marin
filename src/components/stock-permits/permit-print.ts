"use client";

import { tspm } from "@/i18n/stock-permits";
import { currentActivityActor } from "@/lib/activity-actor";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { getCompanySettings } from "@/lib/settings/company-settings-store";
import { stockPermitTotalQty } from "@/lib/stock-permits-store";
import { buildPermitHtml } from "@/lib/stock-permit-print";
import { getWarehouseById } from "@/lib/warehouses-store";
import type { Locale } from "@/types/i18n";
import type { StockPermitRecord } from "@/types/stock-permit";

export function warehouseLabel(id: string, locale: Locale): string {
  const w = getWarehouseById(id);
  if (!w) return id;
  return `${locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr} · ${w.code}`;
}

export function permitUserName(p: StockPermitRecord, locale: Locale): string {
  return locale === "ar" ? p.userNameAr || p.userNameEn : p.userNameEn || p.userNameAr;
}

/** A4 permit HTML for the browser print dialog. */
export function permitHtml(p: StockPermitRecord, locale: Locale): string {
  const ar = locale === "ar";
  const co = getCompanySettings();
  const actor = currentActivityActor();
  const meta = [
    { label: tspm(locale, "spm.f.date"), value: formatIsoDate(p.documentDate, locale) },
    { label: tspm(locale, "spm.f.warehouse"), value: warehouseLabel(p.warehouseId, locale) },
    { label: tspm(locale, p.type === "issue" ? "spm.f.partyIssue" : "spm.f.partyReceive"), value: p.party || "—" },
    { label: tspm(locale, "spm.f.reference"), value: p.reference || "—" },
    { label: tspm(locale, "spm.col.user"), value: permitUserName(p, locale) },
    { label: tspm(locale, "spm.d.posted"), value: formatDateTime(p.postedAt, locale) },
  ];
  return buildPermitHtml({
    locale: ar ? "ar" : "en",
    companyName: ar ? co.nameAr || co.nameEn : co.nameEn || co.nameAr,
    companyAddress: ar ? co.addressAr || co.addressEn : co.addressEn || co.addressAr,
    companyPhone: co.phone,
    title: tspm(locale, p.type === "issue" ? "spm.type.issue" : "spm.type.receive"),
    number: p.number,
    status: p.status === "void" ? tspm(locale, "spm.status.void") : null,
    meta,
    columns: { no: "#", code: ar ? "الكود" : "Code", item: tspm(locale, "spm.f.item"), qty: tspm(locale, "spm.f.qty") },
    lines: p.lines.map((l) => ({ code: l.itemCode, name: ar ? l.nameAr || l.nameEn : l.nameEn || l.nameAr, qty: formatCount(l.qty, locale) })),
    totalLabel: tspm(locale, "spm.p.total"),
    total: formatCount(stockPermitTotalQty(p), locale),
    notes: p.notes,
    signatures: [tspm(locale, "spm.p.signIssuer"), tspm(locale, "spm.p.signParty")],
    printedBy: `${tspm(locale, "spm.p.printedBy")}: ${ar ? actor.nameAr || actor.nameEn : actor.nameEn || actor.nameAr} · ${formatDateTime(new Date().toISOString(), locale)}`,
  });
}
