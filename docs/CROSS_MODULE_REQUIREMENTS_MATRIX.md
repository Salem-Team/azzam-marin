# Cross-module requirements matrix

**Date:** 2026-12-07  
**Suite:** `npm test` **533/533** · Chrome walk **ok=true**

| Theme | Authoritative store / rule | Status |
|---|---|---|
| Stock identity / available qty | ledger else 0 via `resolveItemOnHand` | PASS |
| Catalog seed qty | Informational / opening suggestion | PASS |
| Sales returns | `sales-returns-store` → `receiveStock` | PASS |
| Purchase-to-supplier return | — | OUT_OF_ANNEX |
| Opening reconcile | preview + confirm | PASS preview; WAITING auto-migrate |
| GR / SI / PI / transfer posting | op ids / clientRequestId / locks | PASS |
| Low-stock | company view = alerts path | PASS |
| Annex 01 FE | 307/307 | PASS |
| Annex 02 FE | 293/293 interim | PASS FE / DEC OPEN |
