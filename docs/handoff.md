# Current State

## Current phase
Phase 20 complete

## Owner
Claude Code + Codex

## Last verified commit
b9c64e8 (Phase 15 code) — Phase 16 was live Shopify verification and did not require code changes

## What is complete

### Phase 1
- Monorepo scaffold created
- `apps/api` and `apps/web` boot cleanly
- `packages/shared` and `packages/config` exist
- docs and automation/n8n placeholders exist
- pnpm install passes

### Phase 2
- Full Prisma schema implemented
- Initial migration created and applied
- Seed data created and validated
- Shared domain enums added
- Shared Zod schemas added
- Shared API contract layer added
- `docs/api-contracts.md` added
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
  - `POST /api/suppliers`
  - `PATCH /api/suppliers/:id`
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
  - `PATCH /api/orders/:id` for `fulfillmentStatus`
  - `PATCH /api/orders/:id` for `riskStatus`
- Ticket-side operator mutation added:
  - `PATCH /api/tickets/:id` for `sentiment`
- Thin route handlers preserved with service-layer ownership
- Order and ticket mutation flows verified against real records
- Missing order paths correctly return 404

### Phase 9
- Dashboard/operator controls wired for order and ticket workflow updates
- `OrderFulfillmentSelect` added with optimistic UI and auto-revert on failure
- `OrderRiskSelect` added with optimistic UI and auto-revert on failure
- `TicketSentimentSelect` added with optimistic UI and auto-revert on failure
- Order-update workflow runs surfaced in `/workflow-runs`
- Operator workflow mutation layer verified end to end with clean build/typecheck

### Phase 10
- Approval-gated Shopify publish flow added
- Shopify service/gateway layer added
- Guarded `POST /api/products/:id/publish` added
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
- API dotenv root path fixed by changing `MONOREPO_ROOT` from `../../..` to `../../../..`
- API now resolves the monorepo root `.env` instead of incorrectly resolving `apps/.env`
- Shopify config no longer depends on shell-exported environment variables just to be discovered
- Publish gate and failure paths re-confirmed after env fix
- Operator setup is now: populate `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_ACCESS_TOKEN` in the root `.env` to enable real publish attempts

### Phase 12
- Publish UI hardened with explicit client-side states:
  - non-active product
  - active with missing price
  - publish pending
  - already published / sync state
- Client-side guardrails now block wasted publish calls for products without `targetPrice`
- Publish failure feedback simplified and auto-clears cleanly
- Failure paths re-confirmed:
  - 503
  - 404
  - 422
  - 502
- Failed publish still leaves `shopifyProductId` null

### Phase 13
- Shopify publish success-path code completed
- `shopifyVariantId` persistence added to `ProductVariant` on successful publish
- `publishProductAction` now returns structured success metadata including `shopifyProductId` and `created`
- Product publish button now shows explicit success feedback:
  - `Published!` on first create
  - `Synced!` on resync
- Failure paths re-verified and remain safe
- Live success-path verification was still pending valid credentials at the end of this phase

### Phase 14
- Publish visibility and reconciliation UI improved
- `ProductSummary` typing now includes `updatedAt`
- Products page passes publish metadata into `ProductPublishButton`
- Published state shows an updated timestamp under the Shopify ID badge
- Workflow runs page improved for publish visibility:
  - header summary for publish success/failure counts
  - indigo styling for `product-publish` rows
  - clearer product context in `triggerRef` cell
- Junk order `7777777` confirmed as transient test artifact, not seed data
- Repo remains build-clean and typecheck-clean

### Phase 15
- Product list API now attaches real publish workflow history to each product via one batched `workflowRun.findMany`
- `LastPublishRun` added to `ProductSummary`
- `ProductPublishButton` no longer infers publish state from generic `updatedAt`
- Publish visibility now uses actual workflow data:
  - published + completed run → real publish timestamp shown
  - published + failed run → last sync failed
  - unpublished + failed run → previous attempt failed
- Verified that failed publish still leaves `shopifyProductId` null and that failed workflow state flows through to UI

### Phase 16
- Live Shopify publish path verified end to end against `skybridgecx.myshopify.com`
- Real Dev Dashboard app token with `write_products` scope successfully created via client credentials grant
- Direct Shopify GraphQL `productCreate` test succeeded
- Local publish endpoint succeeded for real local product:
  - local product id: `98dc73d6-9ee2-432e-86e9-9931341b7a1c`
  - persisted `shopifyProductId`: `9433863389439`
  - persisted `shopifyVariantId`: `48323820454143`
- Successful `product-publish` workflow run recorded
- Failure behavior remained safe:
  - failed publish left `shopifyProductId` null
  - failed workflow history remained visible
- The publish system is now proven against a live Shopify store, not just mocks/failure paths

## What is intentionally stubbed
- AI/OpenAI service layer
- JWT/auth middleware
- Klaviyo/Meta/Merchant wrappers
- n8n callback handler / broader workflow pack wiring
- full external sync layer
- advanced queue/background job architecture
- deeper audit-log UI visibility beyond current workflow pages
- richer Shopify reconciliation tooling for already-linked products
- broader post-publish sync/update workflows

## What is broken
- Nothing currently verified as broken
- Fastify request logger still uses deprecated `reply.getResponseTime()` and should later move to `reply.elapsedTime`
- Margin Alerts card still intentionally unresolved / placeholder
- Shopify client secret was exposed during manual setup/testing and should be rotated immediately; after rotation, mint a fresh access token and update root `.env`
- Current access token is short-lived and operationally manual; no automated token refresh flow exists yet

### Phase 17
- `GET /api/products` now computes `shopifyDrifted` and `lastSuccessfulPublishAt` server-side
- Drift detection: `product.updatedAt > lastSuccessAt (completedAt of most recent completed run)` — no false positives immediately post-publish because `completeRun()` is called after `db.product.update()`
- `lastSuccessfulPublishAt` added separately from `lastPublishRun.completedAt` — gives the correct last-success date even when the most recent run is a failure
- `ProductPublishButton` now shows four distinct states for published products:
  - in sync: `published {date}` + muted sync link
  - drifted: `out of sync` orange chip + real publish date + orange-bordered "Sync to Shopify"
  - last sync failed: `last sync failed` note + orange-bordered button
  - drifted + failed: all indicators (worst case — operator knows both that a resync is needed and that the last attempt failed)
- Drift + failure safety confirmed: failed publish preserves `shopifyProductId`, drift state, and last-run status unchanged
- Drift detection verified: editing a published product flips `shopifyDrifted=true`; failed publish does not clear drift

### Phase 18
- `resyncProduct` service added to `publish-service.ts`:
  - gate: `assertResyncReady` — requires `shopifyProductId != null` (422 if not linked), `status === "active"`, `targetPrice != null`
  - calls `updateShopifyProduct` only — never create; `shopifyProductId` cannot change in a resync
  - workflow name `"product-resync"` (distinct from `"product-publish"` in history)
  - audit ref `"shopify-resync"` for both attempt and outcome
  - `completeRun` called after Shopify success — sets `completedAt > product.updatedAt`, clearing drift naturally without a redundant product record touch
  - failed resync: product unchanged, `shopifyProductId` preserved, workflow remains visible
- `POST /api/products/:id/resync` route added — same credential check + error mapping as publish, thin handler
- Drift detection batch query expanded to include both `"product-publish"` and `"product-resync"` runs — successful resyncs now clear `shopifyDrifted`
- `resyncProductAction` added to `actions.ts` — calls `/resync`, returns `ResyncResult`, revalidates `/products`
- `ProductPublishButton` split into `handlePublish` (→ `publishProductAction`) and `handleResync` (→ `resyncProductAction`) — explicit, no shared handler for different flows
- Failure safety verified:
  - resync on unlinked product → 422 ✓
  - resync on linked product with bad token → 502, `shopifyProductId` unchanged, drift preserved ✓
  - `product-resync` failed workflow run recorded in history ✓

### Phase 19
- `getShopifyProduct(config, shopifyProductId)` GET helper added to `shopify-client.ts`; `ShopifyRemoteProduct` interface exported
- New `reconcile-service.ts`: `reconcileProduct(db, productId, shopifyConfig)` — pure read (no DB write, no audit, no WorkflowRun); loads local product, asserts `shopifyProductId` exists (`ReconcileGateError` if not), fetches Shopify remote state via GET, compares `title` and `price` (2dp normalized); returns `ReconcileResult { status: "in_sync" | "mismatch", diffs[], checkedAt, remote snapshot }`
- `GET /api/products/:id/reconcile` added — 503/404/422/502 error map, thin handler
- `checkReconciliationAction` server action added — GET fetch, typed `CheckReconcileResult` union
- `ProductPublishButton` updated for published products: "Check Shopify" button below Sync; separate `isReconciling` state; inline result:
  - `in_sync` → dim green "✓ in sync with Shopify" (auto-clears 8s)
  - `mismatch` → orange "⚠ mismatch" chip + per-field diff rows (field: remote value)
  - error → dim red "remote check failed"
- Live verification against `skybridgecx.myshopify.com`:
  - title mismatch detected: local `"SHOPIFY-LIVE-001"` vs remote `"Shopify Live Test Product"`
  - price in sync: both `$29.99`
  - `checkedAt`, `remote` snapshot, and `diffs[]` all correctly populated
- Failure safety verified: 422 for unlinked product; 502 for Shopify auth failure; product record untouched in all cases

### Phase 20
- `reconcile-service.ts` expanded from 2 to 4 compared fields: title, price, sku (if remote variant exists), product_type (nullish-normalized; "" == null to match publish behavior)
- `shopifyDrifted` now computed inside `reconcileProduct` via a `workflowRun.findFirst` query (no longer inferred by callers)
- 4-way `ReconcileStatus`: `in_sync | local_ahead | remote_changed | mismatch`
  - `in_sync`: no diffs, no local drift
  - `local_ahead`: no field diffs, but local was edited since last sync → resync to push
  - `remote_changed`: diffs exist, no local drift → Shopify was changed externally → inspect
  - `mismatch`: diffs AND local drift → both sides diverged → inspect
- `recommendedAction: "none" | "resync" | "inspect"` added to `ReconcileResult`
- `local` and `remote` full snapshots added to result — self-contained, no second request needed
- `CheckReconcileResult` in `actions.ts` updated to include all new fields
- `ProductPublishButton` — `ReconcileDisplay` sub-component replaces inline mismatch render:
  - status icon + label per status (✓ green / △ blue / ⚡ orange / ⚠ orange)
  - per-diff row shows `field  local → remote` with remote value in orange
  - `recommendedAction` shown as a dim italic hint below diffs
- Live verified: title `"SHOPIFY-LIVE-001"` (local) vs `"Shopify Live Test Product"` (remote) → `status: mismatch`, `recommendedAction: inspect`; price/sku/product_type all match — no false positives
- Gate path: 422 for unlinked product ✓; remote fetch failure path unchanged ✓

### Phase 21
- `ProductFilterSchema` in shared contracts extended with `lowMarginOnly: z.coerce.boolean().optional()`
- `GET /api/products?lowMarginOnly=true` now filters by `grossMarginTarget IS NULL OR grossMarginTarget < 0.3`
- `LOW_MARGIN_THRESHOLD = 0.3` defined as a named constant at the top of the products route (consistent with products page threshold)
- Dashboard `page.tsx` Margin Alerts card wired to `fetchCount("/api/products", { lowMarginOnly: "true" })`
- Card shows real count with sub-label "low or missing margin"; degrades to "—" / "API unavailable" if API is down
- Verified: 2 of 3 products flagged (both have null grossMarginTarget) — correct, matches what the products page locally computes
- typecheck clean, build clean

### Phase 22
- `AuditLogFilterSchema` added to shared contracts: `entityType`, `entityId`, `action` optional params
- `GET /api/audit-logs` added — pagination + filter by entityType/entityId/action, ordered by createdAt desc
- Registered under `/api/audit-logs` in routes barrel
- `AuditLogSummary` interface + `getAuditLogs()` fetcher added to `apps/web/src/lib/api.ts`
- `/audit-logs` page added: timeline table with Time | Entity | ID (truncated) | Action | Actor | Ref | Before | After
- Action color-coding: create=green, update=indigo, delete=red, approve=emerald, reject=orange, trigger=purple
- Before/after columns show compact key:value summaries (top 4 fields, "+N more" if truncated)
- Entity type breakdown shown in header (e.g. "product (26) candidate (2)")
- "Audit Log" nav item added to Sidebar with ClipboardList icon
- Verified: 28 total entries, entityType=product filter → 26 ✓, first entry is latest shopify-resync failure ✓
- typecheck clean, build clean

### Phase 23
- `/audit-logs` page now accepts `searchParams` (`entityType`, `entityId`, `action`) — passes through to `getAuditLogs()` so the page renders pre-filtered
- Active filter banner shown when any param is present: entity type + truncated ID + "clear ×" link back to unfiltered view
- Entity-type breakdown only shown on the unfiltered view (not while filtered)
- Empty state message contextual: "No audit entries match this filter." vs "No audit entries yet."
- ID cells in the audit log table are now `<Link>` — click any row's ID to drill into that specific entity's history
- Products page: "history" link added to each row pointing to `/audit-logs?entityType=product&entityId=<id>`
- Verified: `?entityType=product&entityId=98dc73d6…` → 11 entries, all entityType=product ✓
- typecheck clean (exactOptionalPropertyTypes guard applied), build clean

### Phase 24
- "history" drill-down links added to orders, candidates, and suppliers pages
- Each row links to `/audit-logs?entityType=<type>&entityId=<id>` using the exact entityType strings written by each service: `"order"`, `"product_candidate"`, `"supplier"`
- Consistent with products page pattern from Phase 23
- All three pages: added `import Link`, added "Log" column header, added history cell per row
- typecheck clean, build clean — candidates/orders/suppliers all appear as dynamic routes in build output

### Phase 25
- Support page: "history" link added per ticket row → `/audit-logs?entityType=ticket&entityId=<id>`
- entityType string matches what tickets route writes: `"ticket"`
- Audit drill-down surface now consistent across all five entity pages: products, orders, candidates, suppliers, support/tickets
- typecheck clean, build clean

### Phase 26
- Creatives page: "Log" history link added per row → `/audit-logs?entityType=creative_asset&entityId=<id>`; entityType matches what creative-service writes: `"creative_asset"`
- Audit drill-down now covers all six entity pages: products, orders, candidates, suppliers, tickets, creatives
- Dashboard Workflow Runs stat card: `fetchCount("/api/workflows/runs", { status: "failed" })` added to Promise.all; sub-label now shows "N failed" when failures exist, falls back to "all time" when clean
- Uses existing WorkflowRunFilterSchema `status` param — no new API needed
- typecheck clean, build clean

### Phase 27
- Dashboard Workflow Runs card: `fetchCount` for `status=running` added; sub-label now composes both signals — "N failed · M running", "N failed", "M running", or "all time" — whichever are non-zero
- `getWorkflowRuns()` in `api.ts` extended to accept `{ workflowName?, status? }` filter params
- Workflow runs page accepts `searchParams` (`workflowName`, `status`); passes through to `getWorkflowRuns()`
- Active filter banner: shows active workflowName + status with color-coded label + "clear ×" link; Shopify publish summary only shown on unfiltered view
- Workflow name cells are clickable links → `/workflow-runs?workflowName=<name>` (filter by that workflow)
- Status cells are clickable links → `/workflow-runs?status=<status>` (filter by that status)
- product-resync runs now also styled indigo alongside product-publish
- typecheck clean, build clean

## Next exact task
Phase 28 candidates:
- Live resync SHOPIFY-LIVE-001 to clear known title mismatch (start API, curl resync endpoint, verify)
- Workflow runs page: show link to audit log entries for the same triggerRef
- Orders page: surface financial status color for more statuses

Do not implement yet:
- AI/OpenAI
- JWT/auth
- Klaviyo/Meta/Merchant
- Shopify order sync redesign
- n8n callback sprawl
- broad frontend redesign
- large job/queue systems

## Files most relevant
- `apps/api/src/plugins/env.ts`
- `apps/api/src/routes/api/products.ts`
- `apps/api/src/routes/api/orders.ts`
- `apps/api/src/routes/api/tickets.ts`
- `apps/api/src/routes/api/suppliers.ts`
- `apps/api/src/lib/services/shopify-client.ts`
- `apps/api/src/lib/services/publish-service.ts`
- `apps/api/src/lib/services/candidate-service.ts`
- `apps/api/src/lib/services/product-service.ts`
- `apps/api/src/lib/services/supplier-service.ts`
- `apps/api/src/lib/services/shopify-ingestion.ts`
- `apps/api/src/lib/services/economics.ts`
- `apps/api/src/lib/utils/audit.ts`
- `apps/api/src/lib/utils/workflow.ts`
- `apps/api/src/lib/utils/idempotency.ts`
- `apps/api/src/lib/utils/shopify-verify.ts`
- `apps/api/src/scripts/verify-shopify-webhooks.ts`
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/seed.ts`
- `apps/web/src/lib/actions.ts`
- `apps/web/src/lib/api.ts`
- `apps/web/src/app/page.tsx`
- `apps/web/src/app/products/page.tsx`
- `apps/web/src/app/workflow-runs/page.tsx`
- `apps/web/src/app/support/page.tsx`
- `apps/web/src/app/suppliers/page.tsx`
- `apps/web/src/components/products/ProductPublishButton.tsx`
- `apps/web/src/components/`
- `apps/web/package.json`
- `packages/shared/src/enums.ts`
- `packages/shared/src/schemas/`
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
curl http://localhost:3001/api/suppliers
curl http://localhost:3001/api/products



# confirm token works
curl -X POST "https://skybridgecx.myshopify.com/admin/api/2025-10/graphql.json" \
  -H "Content-Type: application/json" \
  -H "X-Shopify-Access-Token: $TOKEN" \
  -d '{"query":"{ shop { name } }"}'

# direct scope verification
curl -i -X POST "https://skybridgecx.myshopify.com/admin/api/2025-10/graphql.json" \
  -H "Content-Type: application/json" \
  -H "X-Shopify-Access-Token: $TOKEN" \
  -d '{"query":"mutation productCreate($input: ProductCreateInput!) { productCreate(product: $input) { product { id title } userErrors { field message } } }","variables":{"input":{"title":"Scope Test Product"}}}'

# verified local live publish target
curl -i -X POST http://localhost:3001/api/products/98dc73d6-9ee2-432e-86e9-9931341b7a1c/publish

# inspect persisted identifiers
curl http://localhost:3001/api/products/98dc73d6-9ee2-432e-86e9-9931341b7a1c
curl http://localhost:3001/api/workflows/runs


Constraints
Do not implement Phase 18+
Do not add AI/OpenAI yet
Do not add JWT/auth yet
Do not add external sync wrappers yet
Do not add Shopify order sync redesign yet
Do not add n8n callback handler yet
Keep the repo runnable