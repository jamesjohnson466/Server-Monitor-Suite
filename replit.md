# NEXUS RMM

A Remote Monitoring & Management SaaS application for monitoring the availability and response time of HTTPS, TCP, ICMP, UDP, SMTP, and IMAP endpoints. Features a real-time dashboard, incident tracking, alert contacts, and a background check scheduler.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/rmm-app run dev` — run the RMM dashboard frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, Recharts, TanStack Query, Wouter
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for all endpoints)
- `lib/db/src/schema/` — Drizzle schema: monitors, check_results, incidents, alert_contacts
- `artifacts/api-server/src/routes/` — Express route handlers (monitors, checks, incidents, alert-contacts, dashboard)
- `artifacts/api-server/src/lib/checker.ts` — Network probe implementations (HTTPS/TCP/ICMP/UDP/SMTP/IMAP)
- `artifacts/api-server/src/lib/scheduler.ts` — Background check scheduler (10s tick)
- `artifacts/rmm-app/src/pages/` — React pages: dashboard, monitors, monitor-detail, incidents, alert-contacts
- `artifacts/rmm-app/src/components/` — Shared UI components

## Architecture decisions

- OpenAPI-first: all API types generated via Orval from `lib/api-spec/openapi.yaml`
- Scheduler ticks every 10s, respecting each monitor's `intervalSeconds` setting
- ICMP uses `execFile("/bin/ping", [...])` (not `exec`) to prevent shell injection; target is validated against a safe hostname regex before any network call
- TLS certificate validation is enabled by default for HTTPS checks
- UDP timeouts resolve as DOWN (not UP) to prevent false positives
- 30-day uptime bar (90 segments × 8h) built from real `check_results` history

## Product

- **Dashboard**: overall uptime %, monitor counts, open incidents, 24h uptime area chart, monitor type breakdown pie chart
- **Monitor list**: filterable table with live status badges, uptime %, response time, quick actions (pause/resume/check now/delete)
- **Monitor detail**: 30-day uptime bar from real data, response time line chart, recent checks table, incident history
- **Create monitor**: form with protocol-specific config fields (expected status code, keyword match, TLS toggle, SMTP HELO)
- **Incidents**: full incident history with duration and resolution status
- **Alert contacts**: email, webhook, and Slack contact management with enable/disable toggle

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After any OpenAPI spec change: run `pnpm --filter @workspace/api-spec run codegen`, then restart the API server
- `pnpm run typecheck:libs` must be run after schema changes before artifact typechecks will see updated exports
- The `/bin/ping` path is hardcoded for ICMP — verify it exists on the deployment target
- Monitors with `status = 'paused'` are skipped by the scheduler and excluded from uptime recalculation

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
