# Current State

## Current phase
Phase 6 complete

## Owner
Codex + Claude Code

## Last verified commit
6ecad00 feat: add core write mutations and refine service layer (phase 5); phase 6 pending commit

## What is complete

### Phase 1
- Monorepo scaffold created
- apps/api and apps/web boot cleanly
- packages/shared and packages/config exist
- docs and automation/n8n placeholders exist
- pnpm install passes

### Phase 2
- Full Prisma schema implemented
- Initial migration created and applied
- Seed data created and validated
- Shared domain enums added
- Shared Zod schemas added
- Shared API contract layer added
- docs/api-contracts.md added
- Prisma migrate status passes
- Prisma db seed passes

### Phase 3
- Fastify bootstrap refactored into app/server/index layers
- Prisma plugin, env plugin, cors plugin, error handler, and request logger added
- Response helpers added
- Audit, idempotency, and workflow utilities added
- DB-backed read endpoints added for candidates, suppliers, products, creatives, customers, orders, tickets, and workflow runs
- Basic webhook route skeleton added

### Phase 4
- Shopify webhook HMAC verification added
- Shopify webhook ingestion implemented for order/customer payload handling
- Order/customer ingestion services added
- Initial economics helpers added
- Ticket resolve mutation implemented
- Workflow run creation added around webhook processing
- Audit logs added around write-side webhook/ticket flows

### Phase 4 hardening
- Invalid Shopify HMAC now returns 401 before payload validation or business processing
- Signed but schema-invalid payload now returns 400 instead of 500
- Duplicate valid webhook replay is safely skipped
- Idempotency/workflow creation only occurs after HMAC and payload validation
- Verification script added for Shopify webhook behavior
- Web build stabilized by forcing production env in `apps/web` build script so recursive/root builds no longer fail when parent shell has a non-production `NODE_ENV`

### Phase 6
- Dashboard mutation wiring: candidates, products, and support pages now have live create/update flows
- `apps/web/src/lib/actions.ts` added — `"use server"` module with `createCandidateAction`, `updateCandidateAction`, `createProductAction`, `updateProductAction`, `resolveTicketAction`; all call the Fastify API and call `revalidatePath` on success
- `CreateCandidateForm` / `CreateProductForm` — `"use client"` inline forms; collapsed by default, expand on button click, show validation error inline, close and refresh on success
- `CandidateStatusSelect` / `ProductStatusSelect` — `"use client"` inline selects with optimistic update and automatic revert on error
- `ResolveTicketForm` — `"use client"` inline form per unresolved ticket; handles 409 already-resolved gracefully
- Support page rewritten: real ticket list from API with open/total count in header; unresolved tickets show inline resolve form
- `getTickets()` and `TicketSummary` added to `apps/web/src/lib/api.ts`
- All pages remain `force-dynamic` server components; client components are small islands embedded in the server component render tree
- `router.refresh()` called after successful mutations to trigger server component re-render with fresh API data

### Phase 5
- `POST /api/candidates` and `PATCH /api/candidates/:id` implemented
- `POST /api/products` and `PATCH /api/products/:id` implemented
- Write logic extracted into `candidate-service.ts` and `product-service.ts`; route handlers are thin validators only
- `computeGrossMarginTarget` added to economics service; auto-computed on product create/update from landedCost + targetPrice; explicit body value always wins
- `ProductUncheckedUpdateInput` used for product updates to allow FK scalar assignment (candidateId, supplierId)
- P2003 FK constraint violation mapped to 422 in error handler
- `CreateProductCandidateSchema` and `CreateProductSchema` rewritten as explicit `z.object()` to make nullable optional fields use `.nullable().optional()` (previously nullable-but-required due to `.omit()` inheritance)
- Dashboard pages for candidates, products, and orders wired to live API data (`force-dynamic` server components with graceful fallback)
- `apps/web/src/lib/api.ts` added as minimal server-side API client

## What is intentionally stubbed
- AI/OpenAI service layer
- JWT/auth middleware
- Klaviyo/Meta/Merchant wrappers
- Shopify product publish flow
- n8n callback handler / broader workflow pack wiring
- full external sync layer
- richer dashboard mutation wiring
- advanced queue/background job architecture

## What is broken
- Nothing currently verified as broken
- Fastify request logger still uses deprecated `reply.getResponseTime()` and should later move to `reply.elapsedTime`
- Local Prisma workflow currently depends on `.env` being available in `apps/api/.env`

## Next exact task
Phase 7 candidates:
- JWT/auth middleware (protect write routes)
- Supplier write mutations (`POST /api/suppliers`, `PATCH /api/suppliers/:id`)
- Creative write mutations (`POST /api/creatives`, `PATCH /api/creatives/:id`)
- Shopify product publish flow (when candidate approved → product created → push to Shopify)
- AI/OpenAI scoring layer for candidate evaluation
- n8n callback handler wiring

Do not implement yet:
- Klaviyo/Meta/Merchant integrations
- Advanced queue/background job architecture

## Files most relevant — Phase 6 additions
- `apps/web/src/lib/actions.ts`
- `apps/web/src/components/candidates/CreateCandidateForm.tsx`
- `apps/web/src/components/candidates/CandidateStatusSelect.tsx`
- `apps/web/src/components/products/CreateProductForm.tsx`
- `apps/web/src/components/products/ProductStatusSelect.tsx`
- `apps/web/src/components/tickets/ResolveTicketForm.tsx`

## Files most relevant
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/seed.ts`
- `apps/api/src/routes/api/candidates.ts`
- `apps/api/src/routes/api/products.ts`
- `apps/api/src/routes/api/tickets.ts`
- `apps/api/src/routes/api/webhooks.ts`
- `apps/api/src/lib/services/candidate-service.ts`
- `apps/api/src/lib/services/product-service.ts`
- `apps/api/src/lib/services/economics.ts`
- `apps/api/src/lib/services/shopify-ingestion.ts`
- `apps/api/src/lib/utils/audit.ts`
- `apps/api/src/lib/utils/idempotency.ts`
- `apps/api/src/lib/utils/workflow.ts`
- `apps/api/src/lib/utils/shopify-verify.ts`
- `apps/api/src/plugins/error-handler.ts`
- `apps/api/src/scripts/verify-shopify-webhooks.ts`
- `apps/web/src/lib/api.ts`
- `apps/web/src/app/candidates/page.tsx`
- `apps/web/src/app/products/page.tsx`
- `apps/web/src/app/orders/page.tsx`
- `packages/shared/src/enums.ts`
- `packages/shared/src/schemas/candidate.ts`
- `packages/shared/src/schemas/product.ts`
- `packages/shared/src/contracts/index.ts`
- `docs/api-contracts.md`
- `docs/architecture.md`
- `docs/local-setup.md`

## Verification commands

```bash
pnpm install

cd apps/api
pnpm exec prisma migrate status
pnpm exec prisma db seed

cd ~/ecommerce-opsv1
pnpm --filter api verify:shopify-webhooks
pnpm -r typecheck
pnpm -r build

pnpm dev:api
curl http://localhost:3001/health
curl http://localhost:3001/api/orders
curl http://localhost:3001/api/workflows/runs
curl http://localhost:3001/api/tickets

# Phase 5 write mutations
curl -s -X POST http://localhost:3001/api/candidates \
  -H "Content-Type: application/json" \
  -d '{"source":"manual","normalizedName":"Test","productFamily":"test"}' | jq .

curl -s -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -d '{"sku":"TEST-001","title":"Test Product","landedCost":10,"targetPrice":40}' | jq '{success,grossMarginTarget:.data.grossMarginTarget}'
```