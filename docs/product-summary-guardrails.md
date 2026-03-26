# Product Summary Guardrails

Internal reference for ownership, invariants, and safe extension of the product list/summary web boundary.
The product summary contract is structurally complete as of Phase 64. This doc exists to make regressions hard.

---

## Canonical ownership

| Concern | Owner file |
|---------|-----------|
| Shared wire-format schema (`ProductSummarySchema`, `ProductSummaryData`) | `packages/shared/src/contracts/index.ts` |
| Web runtime parse gate — validates every item returned by `GET /api/products` | `apps/web/src/lib/api.ts` (`getProducts()`) |
| Product list rendering — consumes validated `ProductSummary` items | `apps/web/src/app/products/page.tsx` |

`getProducts()` in `apps/web/src/lib/api.ts` is the **canonical web-side product list boundary**. Every product summary item must pass `ProductSummarySchema.safeParse()` before reaching the UI. Malformed items must throw — not silently render as corrupted data.

---

## Non-drift rules

- **Do not** duplicate the `ProductSummary` wire type outside `packages/shared/src/contracts/index.ts`.
- **Do not** bypass `ProductSummarySchema.safeParse` in `getProducts()`. The parse gate must remain on every item.
- **Do not** special-case nested fields (e.g., `lastPublishRun`) outside the canonical `ProductSummarySchema` — if a nested shape needs hardening, update the schema in shared first.
- **Do not** silently coerce malformed product summary items into usable-looking objects — contract failures must throw.
- **Do not** use `fetchList<ProductSummary>(...)` (blind TypeScript cast) — use `fetchList<unknown>` and validate via the schema.

---

## Protected paths

| File | Role |
|------|------|
| `packages/shared/src/contracts/index.ts` | Single source of truth for `ProductSummarySchema` and `ProductSummaryData` |
| `apps/web/src/lib/api.ts` | Web-side runtime parse gate (`getProducts()`) |
| `apps/web/src/app/products/page.tsx` | Product list rendering — consumes only validated summaries |
| `apps/web/src/lib/__tests__/products-summary-web-contract.test.ts` | Web boundary contract tests (16 assertions) |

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

These commands are also enforced by `.github/workflows/product-summary-guardrails.yml`.

---

## Safe extension rules

**Adding a new product summary field:**
1. Add the field to `ProductSummarySchema` in `packages/shared/src/contracts/index.ts`.
2. Rebuild shared: `pnpm run build` from `packages/shared`.
3. The `getProducts()` parse gate in `apps/web/src/lib/api.ts` validates automatically — verify the new field is accepted.
4. Update `apps/web/src/app/products/page.tsx` if the field has a display role.
5. Add assertions to `apps/web/src/lib/__tests__/products-summary-web-contract.test.ts`.

**Where not to add logic:**
- Do not add a local `ProductSummary` interface in any web component or page — the shared type alias is the only definition.
- Do not add extra per-field parse calls in `getProducts()` for nested fields; embed them in `ProductSummarySchema` instead.
- Do not add product-summary semantic logic in rendering components — consume the validated shape and render only.

---

## Do not

- No `fetchList<ProductSummary>(...)` blind cast — any trusted type cast on the raw API response bypasses the schema gate.
- No local duplicate `ProductSummary` interface — `export type ProductSummary = ProductSummaryData` is the only definition.
- No silent `null` coercion for malformed items — a parse failure must throw so callers see a deterministic error.
- No adding display logic for product summary fields in components that are not consumed from the validated type.
- No new product summary wire fields outside `packages/shared/src/contracts/index.ts`.
