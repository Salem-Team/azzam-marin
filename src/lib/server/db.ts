/**
 * OUT OF SCOPE — frontend-only build.
 * No Prisma client. Kept as a stub so accidental imports fail loudly at runtime.
 */

export function getPrismaUnavailableMessage(): string {
  return "Database access is out of scope. This ERP is frontend-only (browser stores).";
}
