---
name: Orval Params Type Collision
description: How to avoid TS2308 collisions from Orval-generated *Params types on nested routes
---

- Orval generates `<OperationIdPascal>Params` in both `api.ts` (Zod schema) and `types/` (TS interface) for any operation with query parameters.
- When both are re-exported from `lib/api-zod/src/index.ts` via `export *`, TypeScript raises TS2308 (duplicate export).
- The fix: **remove query parameters from sub-resource endpoints** (e.g. `/monitors/{id}/checks`, `/monitors/{id}/incidents`). The collision only occurs when a path-parameter route also has query parameters.
- Renaming the operationId alone does NOT fix it — the collision is structural.

**Why:** Encountered during initial codegen for the RMM project. Codegen succeeded but `pnpm run typecheck:libs` failed with TS2308 on `ListMonitorChecksParams` and `ListMonitorIncidentsParams`.

**How to apply:** When designing sub-resource endpoints (nested routes with path params), avoid adding query params. If pagination/filtering is needed on nested routes, handle it with a separate top-level route.
