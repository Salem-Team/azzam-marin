/**
 * NEW-B03 — decision REM-CD-05 (user, 2026-12-12): a sales return's credit and
 * reversed cost are converted at the ORIGINAL INVOICE's FX rate, so a full
 * return nets to zero in any report currency. The return still belongs to the
 * period of its own return date — only the rate date changes.
 * Falls back to the return date when the invoice is unknown.
 */
export function returnFxDate(
  ret: { returnDate: string },
  invoice: { invoiceDate: string } | null | undefined,
): string {
  return invoice?.invoiceDate || ret.returnDate;
}
