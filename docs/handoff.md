# Current State

## Current phase
Phase 3 complete

## Owner
Claude Code

## Last verified commit
ca69009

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

### Phase 3
- **App bootstrap refactor**: split into `index.ts` (thin entry) → `server.ts` (listen + graceful shutdown) → `app.ts` (plugin registration + route registration)
- **Infra plugins** (all `fp()`-wrapped, globally scoped):
  - `plugins/env.ts` — `@fastify/env` config loader, decorates `fastify.config`
  - `plugins/prisma.ts` — `PrismaClient` lifecycle, decorates `fastify.db`
  - `plugins/cors.ts` — `@fastify/cors` wrapper
  - `plugins/error-handler.ts` — centralized ZodError / Prisma / HTTP / 500 handler
  - `plugins/request-logger.ts` — `onRequest` + `onResponse` structured log hooks
- **Response helpers** (`lib/response.ts`): `ok()`, `err()`, `paginated()`
- **Infra utilities**:
  - `lib/utils/audit.ts` — `writeAudit()` helper (writes `AuditLog` row)
  - `lib/utils/idempotency.ts` — `checkIdempotency()`, `markProcessed()`, `markFailed()`
  - `lib/utils/workflow.ts` — `createRun()`, `completeRun()`, `failRun()`
- **Route skeletons** (all DB-backed GETs, 501 stubs for mutating endpoints):
  - `GET /api/candidates` — paginated + filtered (status, productFamily, minScore)
  - `GET /api/candidates/:id` — with products relation
  - `GET /api/suppliers` — paginated + filtered (productFamily, country, verificationStatus)
  - `GET /api/suppliers/:id` — with products relation
  - `GET /api/products` — paginated + filtered (status, category, supplierId), includes supplier/candidate/variants
  - `GET /api/products/:id` — full include (supplier, candidate, variants, creativeAssets)
  - `GET /api/creatives` — paginated + filtered (productId, status, format)
  - `GET /api/creatives/:id`
  - `GET /api/customers` — paginated + filtered (email, sourceChannel, emailConsent)
  - `GET /api/customers/:id` — with orders + tickets
  - `GET /api/orders` — paginated + filtered (customerId, fulfillmentStatus, financialStatus, riskStatus, from/to)
  - `GET /api/orders/:id` — full include (customer, items→product/variant, tickets)
  - `GET /api/tickets` — paginated + filtered (customerId, issueType, resolvedOnly)
  - `GET /api/tickets/:id`
  - `GET /api/workflows/runs` — paginated + filtered (workflowName, status, from/to)
  - `GET /api/workflows/runs/:id`
  - `POST /api/webhooks/shopify` — records `Event` row, returns 202
- **Route registration barrel** (`routes/index.ts`)

## What is intentionally stubbed (Phase 4+)
- `POST/PATCH` on candidates, suppliers, products, creatives — returns 501
- `PATCH /api/tickets/:id/resolve` — returns 501
- `POST /api/webhooks/n8n` — returns 501
- Shopify webhook signature verification
- Order ingestion pipeline
- Economics/margin engine
- AI service layer / LLM calls
- External sync wrappers
- n8n workflow definitions
- Auth / JWT validation middleware
- Web dashboard data fetching

## What is broken
- Nothing verified as broken
- DB requires Docker (postgres:15-alpine on port 5432) — see local-setup.md
- `reply.getResponseTime()` deprecation warning in Fastify 4 request logger — cosmetic, no impact

## Next exact task
Phase 4 only:
- strengthen webhook ingestion backbone
- implement Shopify webhook signature verification
- process Shopify order/customer webhook payloads into internal records
- create workflow run records around webhook processing
- add initial economics/margin service utilities
- implement `PATCH /api/tickets/:id/resolve` if it stays tightly scoped
- keep the repo runnable

Do not implement yet:
- JWT/auth middleware
- n8n callback handler
- AI service layer
- external sync wrappers
- dashboard data wiring

## Files most relevant

### App structure
- `apps/api/src/index.ts` — entry point
- `apps/api/src/server.ts` — listen + graceful shutdown
- `apps/api/src/app.ts` — buildApp() factory, plugin + route registration

### Infra plugins
- `apps/api/src/plugins/env.ts` — config, `fastify.config`
- `apps/api/src/plugins/prisma.ts` — DB, `fastify.db`
- `apps/api/src/plugins/error-handler.ts` — centralized error handler
- `apps/api/src/plugins/cors.ts`
- `apps/api/src/plugins/request-logger.ts`

### Lib
- `apps/api/src/lib/response.ts` — `ok()`, `err()`, `paginated()`
- `apps/api/src/lib/utils/audit.ts`
- `apps/api/src/lib/utils/idempotency.ts`
- `apps/api/src/lib/utils/workflow.ts`

### Routes
- `apps/api/src/routes/index.ts` — registration barrel
- `apps/api/src/routes/api/*.ts` — one file per resource

### Schema and data
- `apps/api/prisma/schema.prisma` — full domain schema
- `apps/api/prisma/migrations/20260319194346_init/migration.sql`
- `apps/api/prisma/seed.ts`

### Shared contracts
- `packages/shared/src/enums.ts`
- `packages/shared/src/schemas/`
- `packages/shared/src/contracts/index.ts`

### Docs
- `docs/api-contracts.md`
- `docs/architecture.md`
- `docs/local-setup.md`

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
pnpm -r typecheck

# Build all
pnpm -r build

# Start API (port 3001)
pnpm dev:api

# Verify all 5 required endpoints
curl http://localhost:3001/health
curl http://localhost:3001/api/candidates
curl http://localhost:3001/api/products
curl http://localhost:3001/api/orders
curl http://localhost:3001/api/workflows/runs
```
