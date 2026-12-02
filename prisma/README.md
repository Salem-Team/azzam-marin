# OUT OF SCOPE — Frontend-only architecture

This folder is a **leftover scaffold** from an aborted full-stack experiment.

**AZZAM MARINE ERP is frontend-only.** Do not use Prisma, SQLite, or these files for product persistence.

Authoritative data lives in browser `localStorage` via `src/lib/*-store.ts`.

Do not run `prisma` against this project as part of the product workflow.
