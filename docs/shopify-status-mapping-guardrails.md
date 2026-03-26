# Shopify Status Mapping Guardrails

Internal reference for ownership, invariants, and safe extension of the Shopify order status mapping seam.
The status mapping contract is structurally complete as of Phase 66. This doc exists to make regressions hard.

---

## Canonical ownership

| Concern | Owner file |
|---------|-----------|
| Shopify → internal status mapping (`mapFinancialStatus`, `mapFulfillmentStatus`) | `apps/api/src/lib/services/shopify-ingestion.ts` |
| Inbound webhook payload validation (Zod schemas) | `apps/api/src/routes/api/webhooks.ts` |
| Contract tests locking all mapping branches and fallbacks | `apps/api/src/lib/__tests__/shopify-status-mapping-contract.test.ts` |

`mapFinancialStatus` and `mapFulfillmentStatus` in `shopify-ingestion.ts` are the **single translation seam** between Shopify's raw status strings and the `FinancialStatus` / `FulfillmentStatus` enum values written to the database. All status translation must go through these functions.

---

## Non-drift rules

- **Do not** duplicate status mapping logic in route handlers, components, or any other service.
- **Do not** change any mapping entry or fallback default without updating `shopify-status-mapping-contract.test.ts` to reflect the new intended behavior.
- **Do not** silently change lossy mappings (e.g., `"partially_refunded"` → `"partially_paid"`) without an explicit semantics phase and contract-test update.
- **Do not** change the `"restocked"` → `"cancelled"` mapping without an explicit semantics review — it is intentional and load-bearing.
- **Do not** move these functions to shared — they are inbound integration functions specific to the API's Shopify contract, not domain contracts.

---

## Protected paths

| File | Role |
|------|------|
| `apps/api/src/lib/services/shopify-ingestion.ts` | Single status translation seam — all Shopify → internal status mapping |
| `apps/api/src/routes/api/webhooks.ts` | Inbound Shopify webhook validation (Zod); calls ingestion service |
| `apps/api/src/lib/__tests__/shopify-status-mapping-contract.test.ts` | Pure-function contract tests (17 assertions) |

### Mandatory validation commands

Run these in order before merging any change that touches the protected paths above:

```sh
# 1. Build shared (apps depend on its dist output)
cd packages/shared && pnpm run build

# 2. API — tests and typecheck
cd apps/api && pnpm run test && pnpm run typecheck

# 3. Web — tests and typecheck
cd apps/web && pnpm run test && pnpm run typecheck
```

These commands are also enforced by `.github/workflows/shopify-status-mapping-guardrails.yml`.

---

## Safe extension rules

**Adding a new Shopify financial status string:**
1. Add the entry to the `map` in `mapFinancialStatus` in `apps/api/src/lib/services/shopify-ingestion.ts`.
2. Add a corresponding assertion to section A or B of `shopify-status-mapping-contract.test.ts`.
3. If the new mapping is lossy or non-obvious, add a comment explaining the intent.

**Adding a new Shopify fulfillment status string:**
1. Add the entry to the `map` in `mapFulfillmentStatus` in `apps/api/src/lib/services/shopify-ingestion.ts`.
2. Add a corresponding assertion to section C or D of `shopify-status-mapping-contract.test.ts`.

**Changing a fallback value:**
1. This is a semantics change — do not do it in a hardening phase.
2. If approved, update both the function body and every affected assertion in `shopify-status-mapping-contract.test.ts`.

**Where not to add logic:**
- Do not add status reinterpretation in `webhooks.ts` or any route handler.
- Do not add a second copy of the financial or fulfillment mapping table anywhere.

---

## Do not

- No route-local or component-local status reinterpretation.
- No duplicate status map tables — `shopify-ingestion.ts` is the only definition.
- No silent fallback changes without updating `shopify-status-mapping-contract.test.ts`.
- No removal of the lossy `"partially_refunded"` → `"partially_paid"` mapping without an explicit semantics phase.
- No removal of the `"restocked"` → `"cancelled"` mapping without an explicit semantics review.
- No new Shopify status handling added outside `mapFinancialStatus` or `mapFulfillmentStatus`.
