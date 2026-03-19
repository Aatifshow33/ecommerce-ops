# Current State

## Current phase
Phase 2 complete

## Owner
Claude Code

## Last verified commit
bb2a43f (Phase 1 scaffold) — Phase 2 commit pending

## What is complete

### Phase 1
- Monorepo scaffold (pnpm workspaces, apps/api, apps/web, packages/shared, packages/config)
- Fastify API bootstrapped with env validation, CORS, health route, pino logging
- Next.js 14 admin shell with Tailwind + sidebar nav (9 sections)
- packages/shared with base types and constants
- packages/config with shared tsconfig bases

### Phase 2
- Full Prisma schema: 13 models, all enums, all relations
- Initial migration applied (`20260319194346_init`)
- Seed data: 3 candidates, 2 suppliers, 1 product (3 variants, 2 creatives), 3 customers, 3 orders, 3 order items, 2 tickets, 3 workflow runs, 3 approvals, 3 events, 3 audit logs
- packages/shared: domain enums, Zod schemas for all 13 entities, API contract types, filter/pagination schemas
- docs/api-contracts.md: full contract spec for all route families

## What is intentionally stubbed
- Route handlers (CRUD endpoints not implemented — Phase 3)
- Webhook ingestion (Phase 3)
- Shopify integration (Phase 3)
- Order ingestion (Phase 3)
- Economics/margin engine (Phase 4)
- AI service layer / LLM calls (Phase 4)
- External sync wrappers (Phase 3)
- n8n workflows (Phase 3)
- Auth / JWT validation middleware (Phase 3)
- Web dashboard data fetching (Phase 3)
- Alert engine (Phase 4)

## What is broken
- Nothing verified as broken
- DB requires Docker (postgres:15-alpine on port 5432) — see local-setup.md
- `pnpm -r build` is web-only; API has no build step blocker but dist/ is not committed

## Next exact task
Phase 3 — Route handlers and data layer:
- Implement CRUD route handlers for all major route families
- Wire Prisma client into Fastify (shared db plugin)
- Add request validation middleware using Zod schemas from packages/shared
- Add JWT auth plugin
- Implement `/api/v1/candidates`, `/api/v1/suppliers`, `/api/v1/products`, `/api/v1/orders`, `/api/v1/tickets`
- Wire web dashboard to real API data

## Files most relevant

### Schema and data
- `apps/api/prisma/schema.prisma` — full domain schema
- `apps/api/prisma/migrations/20260319194346_init/migration.sql` — initial migration
- `apps/api/prisma/seed.ts` — seed script

### Shared contracts
- `packages/shared/src/enums.ts` — all domain enums
- `packages/shared/src/schemas/` — Zod schemas per entity
- `packages/shared/src/contracts/index.ts` — filter/pagination/request contracts

### API
- `apps/api/src/app.ts` — Fastify app factory
- `apps/api/src/env.ts` — env validation plugin
- `apps/api/src/routes/health.ts` — health route

### Docs
- `docs/api-contracts.md` — full API contract spec
- `docs/architecture.md` — stack overview
- `docs/local-setup.md` — setup instructions

## Verification commands

```bash
# Install
pnpm install

# Start DB (Docker required)
docker run --name ecom-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=ecommerce_ops \
  -p 5432:5432 \
  -d postgres:15-alpine

# Copy env and set values
cp .env.example .env

# Run migrations
pnpm --filter api db:migrate

# Seed
pnpm --filter api db:seed

# Typecheck all
pnpm typecheck

# Start API (port 3001)
pnpm dev:api

# Start web (port 3000)
pnpm dev:web

# Verify API
curl http://localhost:3001/health
```
