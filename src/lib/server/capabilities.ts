/** Server capability strings — annex-aligned RBAC scaffold. */

export const CAPABILITIES = [
  "system.admin",
  "users.manage",
  "warehouses.read",
  "warehouses.write",
  "inventory.read",
  "inventory.write",
  "purchasing.read",
  "purchasing.write",
  "sales.read",
  "sales.write",
  "finance.read",
  "finance.write",
  "reports.read",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export const ALL_CAPABILITIES: Capability[] = [...CAPABILITIES];

export type AnnexRoleId =
  | "admin"
  | "warehouse_manager"
  | "warehouse_employee"
  | "sales"
  | "accounts"
  | "purchasing"
  | "readonly";

const ROLE_CAPABILITIES: Record<AnnexRoleId, readonly Capability[]> = {
  admin: ALL_CAPABILITIES,
  warehouse_manager: [
    "warehouses.read",
    "warehouses.write",
    "inventory.read",
    "inventory.write",
    "purchasing.read",
    "reports.read",
  ],
  warehouse_employee: [
    "warehouses.read",
    "inventory.read",
    "inventory.write",
    "purchasing.read",
  ],
  sales: ["sales.read", "sales.write"],
  accounts: ["finance.read", "finance.write", "reports.read"],
  purchasing: [
    "purchasing.read",
    "purchasing.write",
    "warehouses.read",
    "inventory.read",
  ],
  readonly: [
    "warehouses.read",
    "inventory.read",
    "purchasing.read",
    "sales.read",
    "finance.read",
    "reports.read",
  ],
};

function isCapability(value: string): value is Capability {
  return (CAPABILITIES as readonly string[]).includes(value);
}

export function capabilitiesForRole(roleId: string): Capability[] {
  if (roleId === "admin") return [...ALL_CAPABILITIES];
  const caps = ROLE_CAPABILITIES[roleId as AnnexRoleId];
  return caps ? [...caps] : [];
}

export function roleHasCapability(
  roleId: string,
  capability: Capability,
  extraCapabilities: string[] = [],
): boolean {
  if (roleId === "admin") return true;
  const merged = new Set([
    ...capabilitiesForRole(roleId),
    ...extraCapabilities.filter(isCapability),
  ]);
  return merged.has(capability);
}

export function parseRoleCapabilitiesJson(raw: string): Capability[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is Capability => isCapability(String(v)));
  } catch {
    return [];
  }
}