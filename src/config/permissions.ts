/**
 * Frontend-only visibility configuration.
 * Hiding a menu item is NOT authorization — connect to real backend
 * permissions when available. Leave `null` to show all items.
 *
 * Inventory mutations (receive/issue/transfer/stocktaking) do NOT call
 * these helpers. Claiming annex RBAC PASS requires server-side authz.
 */
export type PermissionSet = ReadonlySet<string> | null;

/** Mock: show all navigation entries until backend permissions exist. */
export const MOCK_USER_PERMISSIONS: PermissionSet = null;

export function canViewNavItem(
  permissionKey: string | undefined,
  permissions: PermissionSet,
): boolean {
  if (!permissionKey || permissions === null) return true;
  return permissions.has(permissionKey);
}

/** Always true while MOCK_USER_PERMISSIONS is null — not security enforcement. */
export function canMutateInventory(
  _permissionKey: string,
  permissions: PermissionSet = MOCK_USER_PERMISSIONS,
): boolean {
  if (permissions === null) return true;
  return permissions.has(_permissionKey);
}
