/**
 * Frontend capability helpers only — NOT server session security.
 * UI may hide actions via these keys; that is not an authorization boundary.
 */

export {
  capabilitiesForRole,
  roleHasCapability,
  parseRoleCapabilitiesJson,
  type Capability,
  type AnnexRoleId,
} from "@/lib/server/capabilities";

export { hashPassword, verifyPassword } from "@/lib/server/password";
