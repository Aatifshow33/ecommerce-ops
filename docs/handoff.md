# Current State

## Current phase
Phase 4 bugfix pass complete

## Owner
Claude Code

## Last verified commit
Phase 4 commit pending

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
- App bootstrap refactor: index.ts → server.ts → app.ts
- Infra plugins: env, prisma, cors, error-handler, request-logger
- Response helpers: ok(), err(), paginated()
- Infra utilities: audit.ts, idempotency.ts, workflow.ts
- All domain route GET endpoints DB-backed and verified
- Route registration barrel (routes/index.ts)

### Phase 4
- **Shopify HMAC verification** (`lib/utils/shopify-verify.ts`): `verifyShopifyHmac()` using `crypto.createHmac` + `timingSafeEqual`, padding-safe length check
- **Economics service** (`lib/services/economics.ts`):
  - `safeDecimal()` — parse any scalar to `Prisma.Decimal`, returns 0 on failure
  - `computeLineMargin()` — `(salePrice - unitCost) x quantity`
  - `sumLandedCosts()` — aggregate landed cost across order items
  - `computeOrderMargin()` — `netMargin = (subtotal - discounts) - landedCostTotal - fulfillmentCostTotal`
  - `DEFAULT_FULFILLMENT_COST = $3.00` placeholder when no actual cost available
- **Shopify ingestion service** (`lib/services/shopify-ingestion.ts`):
  - `upsertCustomerFromWebhook()` — create or patch Customer by shopifyCustomerId, write audit log
  - `ingestOrderFromWebhook()` — create or update Order by shopifyOrderId, ingest line items, compute provisional economics, update customer LTV/totalOrders/firstOrderAt
  - `ingestLineItems()` — resolve internal product/variant by shopifyVariantId, compute lineMargin, create OrderItems
  - Status mapping: Shopify financial_status/fulfillment_status to internal Prisma enums
- **Webhook route rewrite** (`routes/api/webhooks.ts`):
  - Scoped `addContentTypeParser('application/json', { parseAs: 'buffer' })` — captures raw body for HMAC without breaking other routes
  - Header validation (Zod): `x-shopify-topic` required
  - HMAC verification when `SHOPIFY_WEBHOOK_SECRET` is set; skips with warning in dev
  - HMAC rejection exits before schema validation, idempotency, Event creation, or WorkflowRun creation
  - Schema-invalid Shopify payloads return `400`; retryable `500` is reserved for genuine processing failures
  - Idempotency: keyed on `X-Shopify-Webhook-Id` (preferred) or `topic:base64(rawBody[0..64])`
  - Event lifecycle: processing -> processed / skipped / failed
  - WorkflowRun created per webhook; completed or failed
  - Handled topics: `orders/create`, `orders/paid`, `orders/updated`, `customers/create`, `customers/update`
  - Unknown topics stored with status `skipped`, no processing error
  - Retry support: failed events reset to `processing` on re-receipt
  - Verification helper: `apps/api/src/scripts/verify-shopify-webhooks.ts`
- **Ticket resolve** (`PATCH /api/tickets/:id/resolve`):
  - Zod body validation: `finalResolution` (required, 1-2000 chars), `refundAmount` (optional, >= 0)
  - 404 if ticket not found, 409 if already resolved
  - Creates WorkflowRun (`ticket-resolve`, trigger: `manual`)
  - Updates `resolvedAt`, `finalResolution`, `refundAmount` (only when provided)
  - Writes audit log with before/after state
  - Returns updated ticket with customer + order includes
- **env.ts**: added `SHOPIFY_WEBHOOK_SECRET` (optional string, not required)

## What is intentionally stubbed (Phase 5+)
- `POST/PATCH` on candidates, suppliers, products, creatives — returns 501
- `POST /api/webhooks/n8n` — returns 501
- Shopify product publish / inventory sync
- Ad-spend allocation in order economics
- JWT/auth middleware
- AI service layer / LLM calls
- External sync wrappers (Klaviyo, Meta, Merchant Center)
- n8n workflow definitions
- Web dashboard data fetching

## What is broken
- Nothing currently verified as broken in Phase 4 webhook scope
- DB requires Docker (postgres:15-alpine on port 5432) — see local-setup.md
- `reply.getResponseTime()` deprecation warning in Fastify 4 request logger — cosmetic, no impact

## Next exact task
Hold on Phase 5 until this Phase 4 webhook bugfix pass is accepted.

## Files most relevant

### App structure
- `apps/api/src/index.ts` — entry point
- `apps/api/src/server.ts` — listen + graceful shutdown
- `apps/api/src/app.ts` — buildApp() factory

### Infra plugins
- `apps/api/src/plugins/env.ts` — config (includes SHOPIFY_WEBHOOK_SECRET)
- `apps/api/src/plugins/prisma.ts` — DB, `fastify.db`
- `apps/api/src/plugins/error-handler.ts`
- `apps/api/src/plugins/cors.ts`
- `apps/api/src/plugins/request-logger.ts`

### Lib utilities
- `apps/api/src/lib/response.ts` — ok(), err(), paginated()
- `apps/api/src/lib/utils/audit.ts` — writeAudit()
- `apps/api/src/lib/utils/idempotency.ts` — checkIdempotency(), markProcessed(), markFailed()
- `apps/api/src/lib/utils/workflow.ts` — createRun(), completeRun(), failRun()
- `apps/api/src/lib/utils/shopify-verify.ts` — verifyShopifyHmac()

### Lib services (Phase 4+)
- `apps/api/src/lib/services/economics.ts` — margin computation utilities
- `apps/api/src/lib/services/shopify-ingestion.ts` — customer + order upsert

### Routes
- `apps/api/src/routes/index.ts` — registration barrel
- `apps/api/src/routes/api/webhooks.ts` — Shopify ingestion pipeline
- `apps/api/src/routes/api/tickets.ts` — includes PATCH /:id/resolve

### Schema and data
- `apps/api/prisma/schema.prisma`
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

## Environment variables
```
DATABASE_URL=postgresql://postgres:password@localhost:5432/ecommerce_ops
JWT_SECRET=<any-string>
SHOPIFY_WEBHOOK_SECRET=<optional — set to enable HMAC verification>
```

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

# Verify health + domain reads
curl http://localhost:3001/health
curl http://localhost:3001/api/orders
curl http://localhost:3001/api/workflows/runs

# Webhook ingestion (dev mode — no HMAC check)
curl -X POST http://localhost:3001/api/webhooks/shopify \
  -H "Content-Type: application/json" \
  -H "X-Shopify-Topic: orders/create" \
  -H "X-Shopify-Webhook-Id: test-001" \
  -d '{"id":1234,"order_number":1001,"email":"buyer@example.com",
       "customer":{"id":5678,"email":"buyer@example.com"},
       "line_items":[],"subtotal_price":"49.99","total_price":"54.99",
       "financial_status":"paid","created_at":"2026-01-01T00:00:00Z"}'

# Ticket resolve
TICKET_ID=<unresolved-ticket-id>
curl -X PATCH "http://localhost:3001/api/tickets/${TICKET_ID}/resolve" \
  -H "Content-Type: application/json" \
  -d '{"finalResolution":"Resolved by support agent"}'
```
