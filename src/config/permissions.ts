/**
 * Frontend-only visibility configuration.
 * Hiding a menu item is NOT authorization — connect to real backend
 * permissions when available. Leave `null` to show all items.
 *
 * Inventory mutations (receive/issue/transfer/stocktaking) do NOT call
 * these helpers.
 *
 * ANNEX COMPLIANCE (mandatory):
 * - `TA-RBAC-01` / `TA-SEC-02` / `TA-AC-22` are **BLOCKED** or **PARTIAL** under FE-only.
 * - Demo persona nav filtering must NEVER be scored as annex RBAC PASS.
 * - See `docs/ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md` (CR-AUTH-01).
 */

import { permissionsForDemoPersona } from "@/lib/settings/demo-persona-store";

export type PermissionSet = ReadonlySet<string> | null;

/** Resolved from demo persona — null means show all. */
export function resolveMockUserPermissions(): PermissionSet {
  return permissionsForDemoPersona();
}

/** @deprecated Prefer resolveMockUserPermissions() — kept for call sites. */
export const MOCK_USER_PERMISSIONS: PermissionSet = null;

export function canViewNavItem(
  permissionKey: string | undefined,
  permissions: PermissionSet = resolveMockUserPermissions(),
): boolean {
  if (!permissionKey || permissions === null) return true;
  return permissions.has(permissionKey);
}

/** Frontend visibility only — not security enforcement. */
export function canMutateInventory(
  _permissionKey: string,
  permissions: PermissionSet = resolveMockUserPermissions(),
): boolean {
  if (permissions === null) return true;
  return permissions.has(_permissionKey);
}
