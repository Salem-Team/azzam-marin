/**
 * Minimal client-side PDF builder for quotations (no external PDF library).
 * Produces a valid single-page text PDF — sufficient for annex “Generate PDF”.
 */

export interface QuotationPdfInput {
  number: string;
  customerName: string;
  quoteDate: string;
  validUntil: string;
  currency: string;
  total: number;
  notes: string;
  lines: Array<{
    itemCode: string;
    quantity: number;
    unitPrice: number;
    discount: number;
  }>;
}

function escapePdfText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/**
 * Build a simple PDF document as a Uint8Array and trigger a download.
 */
export function downloadQuotationPdf(input: QuotationPdfInput): void {
  const lines: string[] = [
    `Quotation ${input.number}`,
    `Customer: ${input.customerName}`,
    `Date: ${input.quoteDate}  Valid until: ${input.validUntil}`,
    "",
    "Item / Qty / Price / Discount",
  ];
  for (const line of input.lines) {
    lines.push(
      `${line.itemCode}  ${line.quantity}  ${line.unitPrice}  ${line.discount}`,
    );
  }
  lines.push("");
  lines.push(`Total: ${input.total} ${input.currency}`);
  if (input.notes.trim()) {
    lines.push(`Notes: ${input.notes.trim()}`);
  }

  const contentLines = lines
    .map((line, i) => {
      const y = 800 - i * 16;
      return `BT /F1 11 Tf 40 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join("\n");

  const objects: string[] = [];
  objects.push("1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n");
  objects.push("2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n");
  objects.push(
    "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n",
  );
  objects.push(
    `4 0 obj<< /Length ${contentLines.length} >>stream\n${contentLines}\nendstream\nendobj\n`,
  );
  objects.push(
    "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n",
  );

  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [encoder.encode("%PDF-1.4\n")];
  const offsets: number[] = [0];
  let cursor = parts[0]!.byteLength;
  for (const obj of objects) {
    offsets.push(cursor);
    const bytes = encoder.encode(obj);
    parts.push(bytes);
    cursor += bytes.byteLength;
  }
  const xrefStart = cursor;
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  xref += `startxref\n${xrefStart}\n%%EOF`;
  parts.push(encoder.encode(xref));

  const total = parts.reduce((n, p) => n + p.byteLength, 0);
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${input.number || "quotation"}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
