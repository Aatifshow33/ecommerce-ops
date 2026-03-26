# Economics Guardrails

Internal reference for ownership, invariants, and safe extension of the economics/margin surface.
Economics logic is structurally complete as of Phase 62. This doc exists to make regressions hard.

---

## Canonical ownership

| Concern | Owner file |
|---------|-----------|
| Pure economics functions (`safeDecimal`, `computeGrossMarginTarget`, `computeLineMargin`, `sumLandedCosts`, `computeOrderMargin`, `DEFAULT_FULFILLMENT_COST`) | `apps/api/src/lib/services/economics.ts` |
| Shared margin threshold (`LOW_MARGIN_THRESHOLD`) | `packages/shared/src/contracts/index.ts` |
| Product create/update — gross margin auto-computation call site | `apps/api/src/lib/services/product-service.ts` |
| Shopify ingestion — line margin and order margin call sites | `apps/api/src/lib/services/shopify-ingestion.ts` |
| API filter gate — `lowMarginOnly` filter using shared threshold | `apps/api/src/routes/api/products.ts` |
| Web display — low-margin badge using shared threshold | `apps/web/src/app/products/page.tsx` |

`economics.ts` is the **single calculation seam**. All margin arithmetic belongs there. Call sites must not re-encode formulas locally.

---

## Non-drift rules

- **Do not** duplicate `LOW_MARGIN_THRESHOLD` outside `packages/shared/src/contracts/index.ts`.
- **Do not** re-encode `computeGrossMarginTarget`, `computLineMargin`, `sumLandedCosts`, or `computeOrderMargin` logic in call sites — delegate to `economics.ts`.
- **Do not** change `safeDecimal`'s silent-ZERO fallback behavior without updating `economics-contract.test.ts` to reflect the new intended behavior.
- **Do not** change `DEFAULT_FULFILLMENT_COST` without updating the `computeOrderMargin` contract tests.
- **Do not** add economics logic to route handlers, components, or web pages.

---

## Protected paths

| File | Role |
|------|------|
| `apps/api/src/lib/services/economics.ts` | Single calculation seam — all margin math |
| `packages/shared/src/contracts/index.ts` | Canonical `LOW_MARGIN_THRESHOLD` definition |
| `apps/api/src/routes/api/products.ts` | `lowMarginOnly` filter consuming shared threshold |
| `apps/web/src/app/products/page.tsx` | Low-margin badge display consuming shared threshold |
| `apps/api/src/lib/__tests__/economics-contract.test.ts` | Pure-function contract tests (28 assertions) |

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

These commands are also enforced by `.github/workflows/economics-guardrails.yml`.

---

## Safe extension rules

**Adding a new economics helper function:**
1. Add it to `apps/api/src/lib/services/economics.ts`.
2. Add assertions to `apps/api/src/lib/__tests__/economics-contract.test.ts` covering the happy path and all edge cases (null inputs, zero denominators, negative values).
3. Call it from the appropriate service (`product-service.ts` or `shopify-ingestion.ts`) — not from route handlers or components.

**Changing `LOW_MARGIN_THRESHOLD`:**
1. Update the value in `packages/shared/src/contracts/index.ts` only.
2. Rebuild shared: `pnpm run build` from `packages/shared`.
3. Both the API filter (`apps/api/src/routes/api/products.ts`) and the web display (`apps/web/src/app/products/page.tsx`) will consume the new value automatically via the shared import.

**Adding a new threshold constant:**
1. Add it to `packages/shared/src/contracts/index.ts` (same location as `LOW_MARGIN_THRESHOLD`).
2. Do not define threshold constants in route files, service files, or component files.

**Where not to add logic:**
- Do not add margin math in `products.ts`, `page.tsx`, or any component file.
- Do not add a parallel threshold constant in any app-level file.
- Do not add economics helpers outside `economics.ts`.

---

## Do not

- No route-local or component-local margin formula re-implementations.
- No duplicate `LOW_MARGIN_THRESHOLD` — the shared constant is the only definition.
- No silent fallback changes in `safeDecimal` without explicit contract-test updates.
- No `DEFAULT_FULFILLMENT_COST` change without updating the `computeOrderMargin` default-path assertions.
- No formula rewrites in this file or its call sites without first updating `economics-contract.test.ts`.
