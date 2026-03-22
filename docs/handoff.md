# Current State

## Current phase
Phase 11 complete

## Owner
Claude Code + Codex

## Last verified commit
Phase 11 — see git log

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
- OrderFulfillmentSelect added with optimistic UI + auto-revert on failure
- OrderRiskSelect added with optimistic UI + auto-revert on failure
- TicketSentimentSelect added with optimistic UI + auto-revert on failure
- Order-update workflow runs surfaced in /workflow-runs
- Operator workflow mutation layer verified end to end with clean build/typecheck

### Phase 11
- Fixed `MONOREPO_ROOT` in `apps/api/src/plugins/env.ts`: `../../..` → `../../../..` so dotenv resolves to monorepo root `.env` (not `apps/.env`)
- `dotenv@17` now logs `injecting env (2) from ../../.env` on startup, confirming Shopify vars are read from file
- SHOPIFY vars documented as commented placeholders in root `.env` — operators uncomment to activate
- All publish gate paths re-verified end-to-end with credentials from file (no shell export required):
  - 503 → no credentials in `.env`
  - 404 → nonexistent product UUID
  - 422 → active product with null targetPrice
  - 502 → Shopify rejects fake access token (shopifyProductId remains null)
- Typecheck and build remain green: 9 dynamic routes

### Phase 10
- `shopify-client.ts` added: thin native-fetch Shopify Admin REST wrapper (no external SDK)
  - `createShopifyProduct` / `updateShopifyProduct` (POST/PUT to Admin API 2024-01)
  - `ShopifyApiError` typed class carries HTTP status + Shopify error body
  - `ShopifyCredentialsMissingError` for unconfigured credentials
  - `requireShopifyConfig(storeDomain, accessToken)` — validates presence before any call
- `publish-service.ts` added: full publish business logic with strict safety guarantees
  - Approval gate: `status === "active"` AND `targetPrice` not null — 422 with descriptive reason on failure
  - WorkflowRun created for every publish attempt (`product-publish`, trigger=manual, ref=productId)
  - Audit log on attempt (before Shopify call), audit log on success (with Shopify IDs), audit log on failure
  - `shopifyProductId` persisted ONLY on success — product record untouched on any failure path
  - Idempotent: if `shopifyProductId` already exists, calls PUT (update) not POST (create)
- `POST /api/products/:id/publish` added to products route; thin handler with typed error mapping:
  - 503 if credentials missing (checked before any DB work)
  - 404 if product not found
  - 422 if approval gate fails (with reason string)
  - 502 if Shopify API returns error (logs shopifyStatus for debugging)
  - 200 with `{ product, shopifyProductId, shopifyVariantId, created }` on success
- `SHOPIFY_STORE_DOMAIN` + `SHOPIFY_ACCESS_TOKEN` added to env plugin as optional properties
- `shopifyProductId` added to `ProductSummary` in `apps/web/src/lib/api.ts`
- `publishProductAction` server action added to `apps/web/src/lib/actions.ts`
- `ProductPublishButton` client component added:
  - Renders only for `status === "active"` products (invisible otherwise)
  - Shows "Publish to Shopify" button if not yet published; "Sync to Shopify" + green ID badge if already has a Shopify ID
  - Loading state while pending; error message with auto-clear
- Products page wired with Shopify column and `ProductPublishButton` per row
- Verification results:
  - 503 returned when `SHOPIFY_STORE_DOMAIN`/`SHOPIFY_ACCESS_TOKEN` not set ✓
  - 422 returned for `draft` product with message "only active products can be published" ✓
  - 422 returned for `active` product with no `targetPrice` with message about missing price ✓
  - 404 returned for nonexistent product ID ✓
  - 502 returned when Shopify API rejects request (401 from fake token) ✓
  - Product `shopifyProductId` remains null after failed publish (record untouched) ✓
  - `product-publish | failed` workflow run visible in `/api/workflows/runs` feed ✓
  - Build remains green: 9 dynamic routes

## What is intentionally stubbed
- AI/OpenAI service layer
- JWT/auth middleware
- Klaviyo/Meta/Merchant wrappers
- n8n callback handler / broader workflow pack wiring
- full external sync layer
- advanced queue/background job architecture
- Shopify publish success path requires real `SHOPIFY_STORE_DOMAIN` + `SHOPIFY_ACCESS_TOKEN` (uncomment in root `.env`)

## What is broken
- Nothing currently verified as broken
- Fastify request logger still uses deprecated reply.getResponseTime() and should later move to reply.elapsedTime
- Margin Alerts card still intentionally unresolved / placeholder
- Test/junk order 7777777 with zero totals remains in dataset and should be cleaned up in a later hygiene pass

## Next exact task
Phase 12 candidates:
- Shopify publish success path end-to-end test with real credentials
- Product variant sync on publish (persist `shopifyVariantId` to `ProductVariant` records)
- Richer audit log UI view (timeline or drill-down per entity)
- Dashboard Margin Alerts stat card wired to real low-margin product count

Do not implement yet:
- AI/OpenAI
- JWT/auth
- Klaviyo/Meta/Merchant
- n8n callback sprawl
- broad frontend redesign
- large background job systems

## Files most relevant
- apps/api/prisma/schema.prisma
- apps/api/prisma/seed.ts
- apps/api/src/routes/api/webhooks.ts
- apps/api/src/routes/api/tickets.ts
- apps/api/src/routes/api/candidates.ts
- apps/api/src/routes/api/products.ts
- apps/api/src/routes/api/suppliers.ts
- apps/api/src/routes/api/orders.ts
- apps/api/src/lib/utils/audit.ts
- apps/api/src/lib/utils/idempotency.ts
- apps/api/src/lib/utils/workflow.ts
- apps/api/src/lib/utils/shopify-verify.ts
- apps/api/src/lib/services/shopify-client.ts
- apps/api/src/lib/services/publish-service.ts
- apps/web/src/components/products/ProductPublishButton.tsx
- apps/api/src/lib/services/economics.ts
- apps/api/src/lib/services/shopify-ingestion.ts
- apps/api/src/lib/services/candidate-service.ts
- apps/api/src/lib/services/product-service.ts
- apps/api/src/lib/services/supplier-service.ts
- apps/api/src/scripts/verify-shopify-webhooks.ts
- apps/web/src/lib/actions.ts
- apps/web/src/app/candidates/page.tsx
- apps/web/src/app/products/page.tsx
- apps/web/src/app/support/page.tsx
- apps/web/src/app/suppliers/page.tsx
- apps/web/src/app/workflow-runs/page.tsx
- apps/web/src/app/page.tsx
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