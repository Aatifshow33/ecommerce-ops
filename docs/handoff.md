# Current State

## Current phase
Phase 9 complete

## Owner
Claude Code + Codex

## Last verified commit
phase 9 complete; pending commit `feat: implement creative write flows, margin alerts, and supplier sample workflow`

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
- `CreateSupplierSchema` fixed: rewritten as explicit `z.object()` so nullable optional fields use `.nullable().optional()` (same fix as candidates/products in Phase 5)
- `POST /api/suppliers` and `PATCH /api/suppliers/:id` implemented; 501 stubs replaced
- `supplier-service.ts` created with `createSupplier` / `updateSupplier` and audit logs; Decimal conversion for unitCost, packagingCost, shippingCostEstimate
- Suppliers page rewritten: live data table (supplierName, country, productFamily, verificationStatus inline dropdown, sampleStatus, unitCost, moq) + `CreateSupplierForm` client island
- `SupplierVerificationSelect` client component added with optimistic update and auto-revert on failure
- `createSupplierAction` / `updateSupplierAction` added to `apps/web/src/lib/actions.ts`
- Workflow runs page rewritten: real data table with workflowName, triggerType, status (color-coded), started/completed timestamps, errorMessage; running/failed counts in header
- Dashboard home page wired to real API counts: Total Orders, Open Tickets (resolvedOnly=false), Workflow Runs all fetch live from API; graceful "—" fallback when API unreachable
- `fetchCount` helper added to `apps/web/src/lib/api.ts` for lightweight count-only queries
- `getSuppliers()`, `getWorkflowRuns()` added to api.ts
- All new pages registered as `force-dynamic`; build remains green (7 dynamic routes)

### Phase 8
- `UpdateOrderSchema` added to `packages/shared/src/schemas/order.ts`: operator-mutable fields only (`fulfillmentStatus`, `riskStatus`); `financialStatus` intentionally excluded (payment-processor driven)
- `UpdateTicketSchema` added to `packages/shared/src/schemas/ticket.ts`: `sentiment` field only (separate from existing resolve flow)
- `PATCH /api/orders/:id` implemented in `apps/api/src/routes/api/orders.ts`; delegates to `order-service.ts`
- `order-service.ts` created with `updateOrder`: wrapped in WorkflowRun (`order-update` / `manual`) + audit log with before/after snapshots
- `PATCH /api/tickets/:id` added in `apps/api/src/routes/api/tickets.ts` (coexists cleanly with `PATCH /:id/resolve`; Fastify routes more-specific path correctly); inline Prisma update + audit log
- `updateOrderAction` / `updateTicketSentimentAction` added to `apps/web/src/lib/actions.ts`
- `OrderFulfillmentSelect` client component: optimistic update + auto-revert on failure; color-coded (unfulfilled=yellow, partially_fulfilled=blue, fulfilled=green, cancelled=gray)
- `OrderRiskSelect` client component: optimistic update + auto-revert; color-coded (low=green, medium=yellow, high=orange, flagged=red)
- `TicketSentimentSelect` client component: optimistic update + auto-revert; null/"— sentiment" option; color-coded (positive=green, neutral=gray, negative=red)
- Orders page rewired: `OrderFulfillmentSelect` and `OrderRiskSelect` inline per row; `financialStatus` read-only color-coded; limit bumped to 50
- Support page updated: `TicketSentimentSelect` for unresolved tickets; static color-coded sentiment display for resolved tickets
- `riskStatus` added to `OrderSummary`; `sentiment` added to `TicketSummary` in `apps/web/src/lib/api.ts`
- Order-update workflow runs verified appearing in `/workflow-runs` feed with `status: "completed"`
- Build remains green: 8 dynamic routes (`/`, `/candidates`, `/products`, `/orders`, `/suppliers`, `/support`, `/workflow-runs`, `/workflow-runs` implicit)

### Phase 9
- `CreateCreativeAssetSchema` fixed: rewritten as explicit `z.object()` — same nullable-but-required fix as candidates/products/suppliers
- `creative-service.ts` created: `createCreativeAsset` / `updateCreativeAsset` with `toDecimal` for `cpa`, audit logs
- `POST /api/creatives` + `PATCH /api/creatives/:id` implemented; 501 stubs replaced; productId FK validated (422 on missing product)
- `CreativeSummary` interface + `getCreatives()` added to `apps/web/src/lib/api.ts`
- `createCreativeAction` / `updateCreativeStatusAction` added to `apps/web/src/lib/actions.ts`
- `CreativeStatusSelect` client component: optimistic update + auto-revert; color-coded (draft=gray, review=yellow, approved=blue, live=green, paused=orange, archived=dim)
- `CreateCreativeForm` client component: product dropdown (populated from API), format + angle selects, optional hook field
- Creatives page fully wired: live data table (product/sku, format, angle, hook, status inline select, CTR%, ROAS, created); live count + `N live` in header
- Margin alert: products page header shows `N low margin` (orange) count; margin cell shows orange value + `low` badge for `grossMarginTarget < 30%` or null
- `SupplierSampleStatusSelect` client component: optimistic update + auto-revert; color-coded (not_requested=gray, requested=yellow, received=green, rejected=red)
- Suppliers page: Sample column replaced static text with `SupplierSampleStatusSelect` inline dropdown
- Workflow runs page: `Ref` column added showing `triggerRef` (the entity UUID that triggered the run, e.g. order ID for order-update runs)
- `triggerRef` added to `WorkflowRunSummary` interface in `apps/web/src/lib/api.ts`
- Build remains green: 9 dynamic routes (`/`, `/candidates`, `/products`, `/orders`, `/creatives`, `/suppliers`, `/support`, `/workflow-runs`, plus static stubs)

## What is intentionally stubbed
- AI/OpenAI service layer
- JWT/auth middleware
- Klaviyo/Meta/Merchant wrappers
- Shopify product publish flow
- n8n callback handler / broader workflow pack wiring
- full external sync layer
- advanced queue/background job architecture

## What is broken
- Nothing currently verified as broken
- Fastify request logger still uses deprecated reply.getResponseTime() and should later move to reply.elapsedTime
- Local Prisma workflow currently depends on .env being available in apps/api/.env

## Next exact task
Phase 10 candidates:
- Richer workflow run detail view (drill-down page or expanded row with full audit trail)
- Dashboard home: wire Margin Alerts stat card (count products with grossMarginTarget < 30%)
- Creative performance metrics ingest (CTR/ROAS/CPA write-back from ad platform)
- Order fulfillment detail view / order line items surfacing

Do not implement yet:
- AI/OpenAI
- JWT/auth
- Klaviyo/Meta/Merchant
- Shopify product publish
- n8n callback sprawl
- large background job systems

## Files most relevant
- apps/api/prisma/schema.prisma
- apps/api/prisma/seed.ts
- apps/api/src/routes/api/suppliers.ts
- apps/api/src/routes/api/candidates.ts
- apps/api/src/routes/api/products.ts
- apps/api/src/routes/api/tickets.ts
- apps/api/src/routes/api/webhooks.ts
- apps/api/src/lib/services/supplier-service.ts
- apps/api/src/lib/services/candidate-service.ts
- apps/api/src/lib/services/product-service.ts
- apps/api/src/lib/services/economics.ts
- apps/api/src/lib/services/shopify-ingestion.ts
- apps/api/src/lib/utils/audit.ts
- apps/api/src/lib/utils/workflow.ts
- apps/web/src/lib/api.ts
- apps/web/src/lib/actions.ts
- apps/web/src/app/page.tsx
- apps/web/src/app/suppliers/page.tsx
- apps/web/src/app/workflow-runs/page.tsx
- apps/web/src/app/candidates/page.tsx
- apps/web/src/app/products/page.tsx
- apps/web/src/app/support/page.tsx
- apps/web/src/app/creatives/page.tsx
- apps/web/src/components/
- packages/shared/src/schemas/supplier.ts
- packages/shared/src/schemas/candidate.ts
- packages/shared/src/schemas/product.ts
- packages/shared/src/schemas/creative.ts
- apps/api/src/routes/api/creatives.ts
- apps/api/src/lib/services/creative-service.ts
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