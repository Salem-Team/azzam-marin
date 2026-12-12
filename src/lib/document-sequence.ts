/**
 * Next `PREFIX-YYYY-NNNN` number: one above the highest existing sequence for
 * that prefix and year. Counting records instead (count + 1) repeated an
 * existing number after a delete (AM-38).
 */
export function nextYearSequenceNumber(
  prefix: string,
  existingNumbers: Iterable<string>,
  year: number = new Date().getFullYear(),
): string {
  const head = `${prefix}-${year}-`;
  let max = 0;
  for (const n of existingNumbers) {
    if (!n.startsWith(head)) continue;
    const seq = Number.parseInt(n.slice(head.length), 10);
    if (Number.isFinite(seq) && seq > max) max = seq;
  }
  return `${head}${String(max + 1).padStart(4, "0")}`;
}
