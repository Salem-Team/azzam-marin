# Business process validation matrix

**Date:** 2026-12-07  
**Automated suite:** `npm test` — **533 pass / 0 fail**  
**Browser:** `http://127.0.0.1:3475` — Chrome walk **ok=true**  
**Evidence:** `docs/_qa-artifacts/post-acceptance-gap-closure/`

| Journey | Initial → action → expected | Stores | Tests / browser | Result |
|---|---|---|---|---|
| A Procurement | Supplier→PO→confirm→GR→stock↑; PI→AP | PO/GR/PI/inventory | journey + walk A.* | PASS |
| B Sales collect | SI post→stock↓ | SI/inventory | journey + walk B.si | PASS |
| C Sales return | Posted SI→SR→sellable↑ once | sales-returns | domain + journey | PASS |
| D Transfer | opId once | inventory | sweep transfer | PASS |
| E Stocktaking | surface load + prior domain | stocktaking | walk + prior | PASS (domain) |
| F SPH / profit | estimate honesty | reports | walk + prior | PASS (domain) |
| G Fiscal | soft close DEC | fiscal | surface load | PARTIAL |
| H Partners | capital FE | partners | surface load | PASS FE |
| Opening reconcile | preview; confirm optional | opening-balance-reconciliation | tests + screenshot | PASS preview; WAITING auto |
| Purchase-to-supplier return | — | — | HTTP 404 + CR | OUT_OF_ANNEX |
