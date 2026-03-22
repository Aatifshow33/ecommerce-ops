# Current State

## Current phase
Phase 15 complete

## Owner
Claude Code + Codex

## Last verified commit
2716686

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
- Web build stabilized by forcing production env in apps/web build script so recursive/root builds no longer fail when parent shell has a non-production NODE_ENV

### Phase 5
- Real write-side mutations added for candidates and products
- Candidate create/update service layer added with audit logs
- Product create/update service layer added with economics recomputation
- Schema definitions for product creation patched to correctly support nullable optional fields
- Prisma FK constraint failures mapped to structured 422 responses
- Candidates, products, and orders pages wired to live API reads

### Phase 6
- Dashboard mutation wiring added for candidates, products, and support flows
- Server actions added for candidate/product create/update and ticket resolve
- Client form/action islands added for candidate creation, product creation, candidate status updates, product status updates, and ticket resolution
- Candidate and product operator flows verified end to end
- Product economics recomputation verified on patch
- Build remains green with dynamic pages where required

### Phase 7
- Supplier write flows added:
  - POST /api/suppliers
  - PATCH /api/suppliers/:id
- Supplier service layer added with Decimal conversion for cost fields and audit logs
- Suppliers page wired to live data with:
  - create supplier form
  - inline verification status updates
  - supplier metadata display
- Workflow runs page wired to real backend data with status/error visibility
- Dashboard home cards now use live counts for orders, open tickets, and workflow runs
- Supplier create/update flows verified end to end
- Repo remains build-clean and typecheck-clean

### Phase 8
- Order-side operator mutations added:
  - PATCH /api/orders/:id for fulfillmentStatus
  - PATCH /api/orders/:id for riskStatus
- Ticket-side operator mutation added:
  - PATCH /api/tickets/:id for sentiment
- Thin route handlers preserved with service-layer ownership
- Order and ticket mutation flows verified against real records
- Missing order paths correctly return 404

### Phase 9
- Dashboard/operator controls wired for order and ticket workflow updates
- OrderFulfillmentSelect added with optimistic UI and auto-revert on failure
- OrderRiskSelect added with optimistic UI and auto-revert on failure
- TicketSentimentSelect added with optimistic UI and auto-revert on failure
- Order-update workflow runs surfaced in /workflow-runs
- Operator workflow mutation layer verified end to end with clean build/typecheck

### Phase 10
- Approval-gated Shopify publish flow added
- Shopify service/gateway layer added
- Guarded POST /api/products/:id/publish added
- Product publish button added to products dashboard
- Failure-path verification completed:
  - 503 when credentials missing
  - 404 for nonexistent product
  - 422 for active product missing price
  - 502 for rejected Shopify auth/token
- Failed publish leaves product unchanged and does not persist Shopify identifiers
- Failed publish creates workflow and audit visibility
- Build remained green

### Phase 11
- Shopify env/config path hardened
- API dotenv root path fixed by changing MONOREPO_ROOT from ../../.. to ../../../..
- API now resolves the monorepo root .env instead of incorrectly resolving apps/.env
- Shopify config no longer depends on shell-exported environment variables just to be discovered
- Publish gate and failure paths re-confirmed after env fix
- Operator setup is now: populate SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN in the root .env to enable real publish attempts

### Phase 12
- Publish UI hardened with explicit client-side states:
  - non-active product
  - active with missing price
  - publish pending
  - already published / sync state
- Client-side guardrails now block wasted publish calls for products without targetPrice
- Publish failure feedback simplified and auto-clears cleanly
- Failure paths re-confirmed:
  - 503
  - 404
  - 422
  - 502
- Failed publish still leaves shopifyProductId null

### Phase 13
- Shopify publish success-path code completed
- shopifyVariantId persistence added to ProductVariant on successful publish
- publishProductAction now returns structured success metadata including shopifyProductId and created
- Product publish button now shows explicit success feedback:
  - Published! on first create
  - Synced! on resync
- Failure paths re-verified and remain safe
- Real live success-path verification remains pending valid Shopify credentials in root .env

### Phase 14
- Publish visibility and reconciliation UI improved
- ProductSummary typing now includes updatedAt
- Products page passes updatedAt into ProductPublishButton
- Published state now shows updated timestamp under the Shopify ID badge
- Workflow runs page improved for publish visibility:
  - header summary for publish success/failure counts
  - indigo styling for product-publish rows
  - clearer product context in triggerRef cell
- Junk order 7777777 confirmed as transient test artifact, not seed data
- Repo remains build-clean and typecheck-clean

### Phase 15
- `GET /api/products` now batch-fetches the most recent `product-publish` WorkflowRun per product (single extra query, not N+1) and attaches it as `lastPublishRun` in the response
- `LastPublishRun` interface added to `api.ts` with `status`, `completedAt`, `errorMessage`, `createdAt`
- `ProductSummary` extended with `lastPublishRun: LastPublishRun | null`
- `ProductPublishButton` updated to use real publish run data instead of generic `updatedAt`:
  - Published state: `published {date}` using `lastPublishRun.completedAt` when status = "completed"
  - Published state: `last sync failed` (orange-dim) with error tooltip when last run failed
  - Ready (unpublished) state: `prev attempt failed` note when last run failed — operators see retry context before clicking
- Failure safety confirmed: `shopifyProductId` remains null after failed publish; `lastPublishRun.status = "failed"` correctly reflects outcome
- Build green: 9 dynamic routes

## What is intentionally stubbed
- AI/OpenAI service layer
- JWT/auth middleware
- Klaviyo/Meta/Merchant wrappers
- n8n callback handler / broader workflow pack wiring
- full external sync layer
- advanced queue/background job architecture
- deeper audit-log UI visibility beyond current workflow pages
- real end-to-end Shopify publish success verification with live credentials
- richer reconciliation tooling for Shopify-linked products

## What is broken
- Nothing currently verified as broken
- Fastify request logger still uses deprecated reply.getResponseTime() and should later move to reply.elapsedTime
- Margin Alerts card still intentionally unresolved / placeholder
- Real Shopify publish success path is still not verified end to end because valid live credentials were not used in verification

## Next exact task
Phase 16 candidates:
- Wire Dashboard Margin Alerts stat card to real low-margin product count
- Richer audit log UI view (timeline or drill-down per entity)
- Verify real Shopify publish success path with live credentials (uncomment vars in root `.env`)

Do not implement yet:
- AI/OpenAI
- JWT/auth
- Klaviyo/Meta/Merchant
- Shopify order sync redesign
- n8n callback sprawl
- broad frontend redesign
- large background job systems

## Files most relevant
- apps/api/src/plugins/env.ts
- apps/api/src/routes/api/products.ts
- apps/api/src/routes/api/orders.ts
- apps/api/src/routes/api/tickets.ts
- apps/api/src/routes/api/suppliers.ts
- apps/api/src/lib/services/shopify-client.ts
- apps/api/src/lib/services/publish-service.ts
- apps/api/src/lib/services/candidate-service.ts
- apps/api/src/lib/services/product-service.ts
- apps/api/src/lib/services/supplier-service.ts
- apps/api/src/lib/services/shopify-ingestion.ts
- apps/api/src/lib/services/economics.ts
- apps/api/src/lib/utils/audit.ts
- apps/api/src/lib/utils/workflow.ts
- apps/api/src/lib/utils/idempotency.ts
- apps/api/src/lib/utils/shopify-verify.ts
- apps/api/src/scripts/verify-shopify-webhooks.ts
- apps/api/prisma/schema.prisma
- apps/api/prisma/seed.ts
- apps/web/src/lib/actions.ts
- apps/web/src/lib/api.ts
- apps/web/src/app/page.tsx
- apps/web/src/app/products/page.tsx
- apps/web/src/app/workflow-runs/page.tsx
- apps/web/src/app/support/page.tsx
- apps/web/src/app/suppliers/page.tsx
- apps/web/src/components/products/ProductPublishButton.tsx
- apps/web/src/components/
- apps/web/package.json
- packages/shared/src/enums.ts
- packages/shared/src/schemas/
- packages/shared/src/contracts/index.ts
- docs/api-contracts.md
- docs/architecture.md
- docs/local-setup.md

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
curl http://localhost:3001/api/suppliers
curl http://localhost:3001/api/products