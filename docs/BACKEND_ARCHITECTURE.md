# Backend Architecture — OUT OF SCOPE

> **AZZAM MARINE ERP product mode: frontend only.**

This document previously described an experimental Prisma/SQLite scaffold. That work is **not** part of the product architecture.

- Persistence: browser `localStorage` stores (`docs/FRONTEND_DATA_ARCHITECTURE.md`).
- `prisma/` folder: leftover archive + README stating out of scope.
- `/api/*`: honest `501` / health JSON only — not business APIs.
- Do not claim production database readiness, ACID, or server RBAC.

See [`FRONTEND_FINALIZATION_BASELINE.md`](./FRONTEND_FINALIZATION_BASELINE.md).
